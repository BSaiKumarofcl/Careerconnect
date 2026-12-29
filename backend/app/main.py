import asyncio
import hmac
import json
import logging
import os
import threading
import time
from contextlib import asynccontextmanager
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from urllib.request import Request, urlopen

from fastapi import (FastAPI,Depends, HTTPException, status, Query, Request)
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
from .database import get_db,engine,Base
from .schemas import (UserRegister, UserLogin, UserResponse, TokenResponse, JobCreate, JobResponse, ApplicationResponse)
from .models import User, Job, Application, GeocodedPlace, UngeocodedPlace
from .auth import (hash_password, verify_password, create_access_token)
from .dependencies import get_current_user, recruiters_only, candidates_only
from .job_feed import get_job_feed, refresh_job_feed_periodically

Base.metadata.create_all(bind=engine)

logger = logging.getLogger(__name__)
_geocode_lock = threading.Lock()
_last_geocode_request = 0.0

@asynccontextmanager
async def lifespan(_):
    feed_task = asyncio.create_task(refresh_job_feed_periodically())
    yield
    feed_task.cancel()
    try:
        await feed_task
    except asyncio.CancelledError:
        pass

app=FastAPI(
    title="CareerConnect API",
    description="API for CareerConnect platform",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        origin.strip()
        for origin in os.getenv(
            "FRONTEND_ORIGINS",
            "http://localhost:5173,http://127.0.0.1:5173,http://localhost:5174,http://127.0.0.1:5174",
        ).split(",")
        if origin.strip()
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/")
def home():
    return {"message": "Welcome to CareerConnect API!"}

#REGISTER
@app.post("/auth/register", response_model=UserResponse, status_code=status.HTTP_201_CREATED)
def register(user: UserRegister, db: Session = Depends(get_db)):
    existing_user = db.query(User).filter(User.email == user.email).first()
    if existing_user:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Email already registered")
    
    hashed_password = hash_password(user.password)
    new_user = User(name=user.name, email=user.email, password=hashed_password, role=user.role)
    db.add(new_user)
    db.commit()
    db.refresh(new_user)
    
    return new_user
#LOGIN
@app.post("/auth/login", response_model=TokenResponse)
def login(user: UserLogin, db: Session = Depends(get_db)):
    db_user = db.query(User).filter(User.email == user.email).first()
    if not db_user or not verify_password(user.password, db_user.password):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid email or password")
    
    access_token = create_access_token(sub={"user_id": db_user.id})
    return {"access_token": access_token, "token_type": "bearer", "user": db_user}

#CURRENT USER
@app.get("/auth/me", response_model=UserResponse)
def get_current_user_info(current_user: User = Depends(get_current_user)):
    return current_user

#GET ALL JOBS
@app.get("/jobs", response_model=list[JobResponse])
def get_all_jobs(db: Session = Depends(get_db)):
    jobs = db.query(Job).all()
    return jobs

@app.get("/external-jobs")
def get_external_jobs(
    search: str = Query(default="", max_length=120),
    location: str = Query(default="", max_length=120),
    db: Session = Depends(get_db),
):
    feed = get_job_feed(db)
    normalized_search = search.casefold().strip()
    normalized_location = location.casefold().strip()
    feed["jobs"] = [
        job for job in feed["jobs"]
        if (not normalized_search or normalized_search in " ".join(
            (job["title"], job["company"], job["summary"], job["category"])
        ).casefold())
        and (not normalized_location or normalized_location in job["location"].casefold())
    ]
    return feed

@app.get("/internal/cron/refresh-job-feed")
def refresh_job_feed_cron(
    request: Request,
    db: Session = Depends(get_db),
):
    cron_secret = os.getenv("CRON_SECRET")
    if not cron_secret:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Scheduled feed refresh is not configured.",
        )
    expected_authorization = f"Bearer {cron_secret}"
    if not hmac.compare_digest(
        request.headers.get("authorization", ""),
        expected_authorization,
    ):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid scheduler authorization.",
        )

    from .job_feed import refresh_job_feed

    refresh_job_feed(db, force=True)
    feed = get_job_feed(db)
    if feed["error"]:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=feed["error"],
        )
    return {"updated_at": feed["updated_at"], "job_count": len(feed["jobs"])}

@app.get("/locations/geocode")
def geocode_location(
    location: str = Query(min_length=2, max_length=180),
    db: Session = Depends(get_db),
):
    global _last_geocode_request
    normalized_location = " ".join(location.split()).casefold()
    cached = db.query(GeocodedPlace).filter(
        GeocodedPlace.location == normalized_location
    ).first()
    if cached:
        return {
            "location": location,
            "found": True,
            "latitude": cached.latitude,
            "longitude": cached.longitude,
            "cached": True,
        }
    not_found = db.query(UngeocodedPlace).filter(
        UngeocodedPlace.location == normalized_location
    ).first()
    if not_found:
        return {"location": location, "found": False, "cached": True}

    with _geocode_lock:
        cached = db.query(GeocodedPlace).filter(
            GeocodedPlace.location == normalized_location
        ).first()
        if cached:
            return {
                "location": location,
                "found": True,
                "latitude": cached.latitude,
                "longitude": cached.longitude,
                "cached": True,
            }
        not_found = db.query(UngeocodedPlace).filter(
            UngeocodedPlace.location == normalized_location
        ).first()
        if not_found:
            return {"location": location, "found": False, "cached": True}

        wait_seconds = 1.05 - (time.monotonic() - _last_geocode_request)
        if wait_seconds > 0:
            time.sleep(wait_seconds)

        query = urlencode({"q": location, "format": "jsonv2", "limit": 1})
        request = Request(
            f"https://nominatim.openstreetmap.org/search?{query}",
            headers={
                "User-Agent": os.getenv(
                    "NOMINATIM_USER_AGENT",
                    "CareerConnect/1.0",
                ),
                "Accept": "application/json",
            },
        )
        try:
            with urlopen(request, timeout=10) as response:
                results = json.loads(response.read().decode("utf-8"))
        except (HTTPError, URLError, TimeoutError, json.JSONDecodeError):
            logger.exception("Location lookup failed for %s", location)
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Location lookup is temporarily unavailable.",
            )
        finally:
            _last_geocode_request = time.monotonic()

        if not results:
            db.add(UngeocodedPlace(location=normalized_location))
            db.commit()
            return {"location": location, "found": False, "cached": False}

        place = GeocodedPlace(
            location=normalized_location,
            latitude=float(results[0]["lat"]),
            longitude=float(results[0]["lon"]),
        )
        db.add(place)
        db.commit()
        return {
            "location": location,
            "found": True,
            "latitude": place.latitude,
            "longitude": place.longitude,
            "cached": False,
        }

#GET JOB BY ID
@app.get("/jobs/{job_id}", response_model=JobResponse)
def get_job_by_id(job_id: int, db: Session = Depends(get_db)):
    job = db.query(Job).filter(Job.id == job_id).first()
    if not job:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Job not found")
    return job

#POST JOB (RECRUITER ONLY)
@app.post("/jobs", response_model=JobResponse, status_code=status.HTTP_201_CREATED) 
def post_job(job: JobCreate, current_user: User = Depends(recruiters_only), db: Session = Depends(get_db)):
    new_job = Job(**job.model_dump(), recruiter_id=current_user.id)
    db.add(new_job)
    db.commit()
    db.refresh(new_job)
    return new_job

#APPLY FOR JOB (CANDIDATE ONLY)
@app.post("/jobs/{job_id}/apply", response_model=ApplicationResponse, status_code=status.HTTP_201_CREATED)
def apply_for_job(job_id: int, current_user: User = Depends(candidates_only), db: Session = Depends(get_db)):
    job = db.query(Job).filter(Job.id == job_id).first()
    if not job:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Job not found")
    
    existing_application = db.query(Application).filter(Application.job_id == job_id, Application.user_id == current_user.id).first()
    if existing_application:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="You have already applied for this job")
    if job.recruiter_id == current_user.id:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="You cannot apply to your own job posting")
    new_application = Application(job_id=job_id, user_id=current_user.id)
    db.add(new_application)
    db.commit()
    db.refresh(new_application)
    return new_application

#RECRUITER: GET ALL APPLICATIONS FOR A JOB
@app.get("/jobs/{job_id}/applications", response_model=list[ApplicationResponse])
def get_applications_for_job(job_id: int, _current_user: User = Depends(recruiters_only), db: Session = Depends(get_db)):
    applications = db.query(Application).filter(Application.job_id == job_id).all()
    return applications

#CANDIDATE: GET ALL APPLICATIONS MADE BY THE CANDIDATE
@app.get("/applications", response_model=list[ApplicationResponse])
def get_applications_for_candidate(current_user: User = Depends(candidates_only), db: Session = Depends(get_db)):
    applications = db.query(Application).filter(Application.user_id == current_user.id).all()
    return applications 

@app.get("/applications/mine", response_model=list[ApplicationResponse])
def get_my_applications(current_user: User = Depends(candidates_only), db: Session = Depends(get_db)):
    applications = db.query(Application).filter(Application.user_id == current_user.id).all()
    result = []
    for application in applications:
        job = db.query(Job).filter(Job.id == application.job_id).first()
        result.append({
            "id": application.id,
            "job_id": application.job_id,
            "user_id": application.user_id,
            "status": application.status,
            "job": job,
        })
    return result

@app.get("/applications/recruiter", response_model=list[ApplicationResponse])
def get_recruiter_applications(current_user: User = Depends(recruiters_only), db: Session = Depends(get_db)):
    applications = (
        db.query(Application)
        .join(Job, Application.job_id == Job.id)
        .filter(Job.recruiter_id == current_user.id)
        .all()
    )
    result = []
    for application in applications:
        job = db.query(Job).filter(Job.id == application.job_id).first()
        candidate = db.query(User).filter(User.id == application.user_id).first()
        result.append({
            "id": application.id,
            "job_id": application.job_id,
            "user_id": application.user_id,
            "status": application.status,
            "job": job,
            "candidate": candidate,
        })
    return result

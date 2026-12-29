import asyncio
import html
import json
import logging
import re
import threading
from datetime import datetime, timezone
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

from .database import sessionLocal
from .models import ExternalJobFeedCache


logger = logging.getLogger(__name__)
FEED_URL = "https://jobicy.com/api/jobs?count=100"
REFRESH_SECONDS = 6 * 60 * 60
_cache_lock = threading.Lock()
FEED_KEY = "jobicy"
SOURCE_URL = "https://jobicy.com/jobs-rss-feed"


def _plain_text(value):
    text = re.sub(r"<[^>]*>", " ", value or "")
    return re.sub(r"\s+", " ", html.unescape(text)).strip()


def _normalize_job(job):
    url = job.get("url")
    if not url or not url.startswith("https://jobicy.com/"):
        return None

    job_types = job.get("jobType") or []
    industries = job.get("jobIndustry") or []
    return {
        "id": str(job.get("id", job.get("jobSlug", url))),
        "title": _plain_text(job.get("jobTitle")),
        "company": _plain_text(job.get("companyName")),
        "location": _plain_text(job.get("jobGeo")) or "Remote",
        "summary": _plain_text(job.get("jobExcerpt"))[:360],
        "employment_type": ", ".join(job_types) if isinstance(job_types, list) else str(job_types),
        "category": ", ".join(industries) if isinstance(industries, list) else str(industries),
        "level": _plain_text(job.get("jobLevel")),
        "posted_at": job.get("pubDate"),
        "url": url,
        "source": "Jobicy",
        "source_url": "https://jobicy.com",
        "remote": True,
    }


def _is_refresh_due(record, now):
    if record.last_attempt_at is None:
        return True
    last_attempt = record.last_attempt_at
    if last_attempt.tzinfo is None:
        last_attempt = last_attempt.replace(tzinfo=timezone.utc)
    return (now - last_attempt).total_seconds() >= REFRESH_SECONDS


def refresh_job_feed(db=None, force=False):
    owns_session = db is None
    db = db or sessionLocal()
    try:
        with _cache_lock:
            record = db.query(ExternalJobFeedCache).filter(
                ExternalJobFeedCache.feed_key == FEED_KEY
            ).first()
            if record is None:
                record = ExternalJobFeedCache(feed_key=FEED_KEY, jobs=[])
                db.add(record)
                db.commit()
                db.refresh(record)

            now = datetime.now(timezone.utc)
            if not force and not _is_refresh_due(record, now):
                return

            record.last_attempt_at = now
            db.commit()

            request = Request(
                FEED_URL,
                headers={
                    "Accept": "application/json",
                    "User-Agent": "CareerConnect/1.0 (public job-feed integration)",
                },
            )
            try:
                with urlopen(request, timeout=20) as response:
                    data = json.loads(response.read().decode("utf-8"))
                if not isinstance(data, dict) or not isinstance(data.get("jobs"), list):
                    raise ValueError("Unexpected response from the Jobicy job feed")
            except (HTTPError, URLError, TimeoutError, ValueError, UnicodeDecodeError):
                logger.exception("Unable to refresh the Jobicy job feed")
                record.error = "The external job feed is temporarily unavailable."
                db.commit()
                return

            jobs = [
                normalized
                for item in data["jobs"]
                if isinstance(item, dict)
                and (normalized := _normalize_job(item)) is not None
                and normalized["title"]
                and normalized["company"]
            ]
            record.jobs = jobs
            record.updated_at = datetime.now(timezone.utc)
            record.error = None
            db.commit()
    finally:
        if owns_session:
            db.close()


def get_job_feed(db=None):
    owns_session = db is None
    db = db or sessionLocal()
    try:
        refresh_job_feed(db)
        record = db.query(ExternalJobFeedCache).filter(
            ExternalJobFeedCache.feed_key == FEED_KEY
        ).first()
        if record is None:
            return {
                "jobs": [],
                "updated_at": None,
                "error": "The external job feed is temporarily unavailable.",
                "source": "Jobicy",
                "source_url": SOURCE_URL,
            }
        return {
            "jobs": record.jobs or [],
            "updated_at": record.updated_at.isoformat() if record.updated_at else None,
            "error": record.error,
            "source": "Jobicy",
            "source_url": SOURCE_URL,
        }
    finally:
        if owns_session:
            db.close()


async def refresh_job_feed_periodically():
    loop = asyncio.get_running_loop()
    while True:
        await loop.run_in_executor(None, refresh_job_feed)
        await asyncio.sleep(REFRESH_SECONDS)

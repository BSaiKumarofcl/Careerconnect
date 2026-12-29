from sqlalchemy import (Column,Integer,String,Text,ForeignKey,UniqueConstraint,Float,DateTime,JSON)
from datetime import datetime, timezone
from .database import Base

class User(Base):
    __tablename__="users"
    id=Column(Integer,primary_key=True,index=True)
    name=Column(String(50),nullable=False)
    email=Column(String(100),nullable=False,unique=True)
    password=Column(String(100),nullable=False)
    role=Column(String(20),nullable=False,default="candidate")

class Job(Base):
    __tablename__="jobs"
    id=Column(Integer,primary_key=True,index=True)
    title=Column(String(100),nullable=False)
    description=Column(Text,nullable=False)
    company=Column(String(100),nullable=False)
    location=Column(String(100),nullable=False)
    salary=Column(Integer,nullable=True)
    recruiter_id=Column(Integer,ForeignKey("users.id"),nullable=False)

class Application(Base):
    __tablename__="applications"
    __table_args__=(UniqueConstraint("job_id","user_id",name="unique_job_user"),)
    id=Column(Integer,primary_key=True,index=True)
    job_id=Column(Integer,ForeignKey("jobs.id"),nullable=False)
    user_id=Column(Integer,ForeignKey("users.id"),nullable=False)
    status=Column(String(20),nullable=False,default="pending")

class GeocodedPlace(Base):
    __tablename__="geocoded_places"
    location=Column(String(180),primary_key=True)
    latitude=Column(Float,nullable=False)
    longitude=Column(Float,nullable=False)
    created_at=Column(DateTime(timezone=True),nullable=False,default=lambda: datetime.now(timezone.utc))

class UngeocodedPlace(Base):
    __tablename__="ungeocoded_places"
    location=Column(String(180),primary_key=True)
    created_at=Column(DateTime(timezone=True),nullable=False,default=lambda: datetime.now(timezone.utc))

class ExternalJobFeedCache(Base):
    __tablename__="external_job_feed_cache"
    feed_key=Column(String(40),primary_key=True)
    jobs=Column(JSON,nullable=False,default=list)
    updated_at=Column(DateTime(timezone=True),nullable=True)
    last_attempt_at=Column(DateTime(timezone=True),nullable=True)
    error=Column(Text,nullable=True)
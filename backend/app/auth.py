import os
import jwt
from datetime import datetime, timedelta,timezone
from pwdlib import PasswordHash
from dotenv import load_dotenv

load_dotenv()
Secret_key=os.getenv("SECRET_KEY")
Algorithm=os.getenv("ALGORITHM")
Token_expiration_minutes=int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES"))
password_hasher=PasswordHash.recommended()

def hash_password(password:str)->str:
    return password_hasher.hash(password)

def verify_password(password:str, hashed_password:str)->bool:
    return password_hasher.verify(password, hashed_password)    

def create_access_token(sub: dict) -> str:
    expiration=datetime.now(timezone.utc)+timedelta(minutes=Token_expiration_minutes)
    payload={"sub":str(sub["user_id"]),"exp":expiration}
    token=jwt.encode(payload,Secret_key,algorithm=Algorithm)
    return token

def decode_access_token(token:str)->int:
    try:
        payload=jwt.decode(token,Secret_key,algorithms=[Algorithm])
        user_id=payload.get("sub")
        if user_id is None:
            raise ValueError("Invalid token: missing subject")
        return int(user_id)
    except jwt.ExpiredSignatureError:
        raise ValueError("Token has expired")
    except jwt.InvalidTokenError:
        raise ValueError("Invalid token")
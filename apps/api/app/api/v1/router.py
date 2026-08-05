from fastapi import APIRouter

from app.api.v1 import auth, goals, habits, journal, tasks, users

api_router = APIRouter()
api_router.include_router(auth.router)
api_router.include_router(users.router)
api_router.include_router(tasks.router)
api_router.include_router(habits.router)
api_router.include_router(goals.router)
api_router.include_router(journal.router)

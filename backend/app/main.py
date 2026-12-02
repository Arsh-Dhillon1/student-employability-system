from fastapi import FastAPI

app = FastAPI(
    title="Student Employability System",
    description="AI-powered student employability and placement optimization platform",
    version="1.0.0"
)

@app.get("/")
def home():
    return {
        "message": "Student Employability System API is running!",
        "status": "success"
    }

@app.get("/health")
def health_check():
    return {
        "status": "healthy"
    }

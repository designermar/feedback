import base64
import json
import re
from typing import Literal, Optional, List, Tuple, Dict, Any

import anthropic
import httpx
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field

from config import get_settings
from prompts import SYSTEM_PROMPT, get_user_prompt


app = FastAPI(
    title="Feedback - DesignCritic API",
    description="AI-powered UI design analysis using Claude's vision capabilities",
    version="1.0.0"
)

# CORS for development
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# Request/Response Models
class AnalyzeRequest(BaseModel):
    image: str = Field(..., description="Image URL or base64 data URI")
    design_type: Literal["landing_page", "dashboard", "mobile_app", "form", "ecommerce", "saas", "other"] = "other"
    audience: Optional[str] = Field(None, description="Target audience description")
    goal: Optional[str] = Field(None, description="Design goal or objective")
    design_system: Optional[str] = Field(None, description="Design system used (e.g., Material Design, custom)")


class UXPrincipleViolation(BaseModel):
    principle: str
    definition: str
    violation: str
    impact: str
    fix: str
    effort: Literal["low", "medium", "high"]
    severity: Literal["critical", "high", "medium", "low"]


class Issue(BaseModel):
    category: str
    issue: str
    impact: str
    fix: str
    research_basis: str
    effort: Literal["low", "medium", "high"]
    severity: Optional[Literal["critical", "high", "medium", "low"]] = None


class AccessibilityAudit(BaseModel):
    keyboard_navigation: str
    screen_reader: str
    color_contrast: str
    semantic_html: str
    focus_indicators: str
    touch_targets: str
    motion: str
    forms: str


class ResponsiveDesignCheck(BaseModel):
    mobile_320px: str
    mobile_375px: str
    tablet_768px: str
    desktop_1440px: str
    issues: List[str]


class AnalyzeResponse(BaseModel):
    overall_score: float
    usability_score: float
    accessibility_score: float
    visual_design_score: float
    quick_summary: str
    ux_principle_violations: List[UXPrincipleViolation]
    critical_issues: List[Issue]
    high_priority: List[Issue]
    medium_priority: List[Issue]
    polish_suggestions: List[Issue]
    strengths: List[str]
    accessibility_audit: AccessibilityAudit
    responsive_design_check: ResponsiveDesignCheck

    class Config:
        extra = "allow"  # Allow extra fields from Claude response


async def fetch_image_as_base64(url: str) -> Tuple[str, str]:
    """Fetch an image from URL and return as base64 with media type."""
    async with httpx.AsyncClient(timeout=30.0) as client:
        response = await client.get(url, follow_redirects=True)
        response.raise_for_status()

        content_type = response.headers.get("content-type", "image/png")
        # Extract just the media type (e.g., "image/png" from "image/png; charset=utf-8")
        media_type = content_type.split(";")[0].strip()

        # Validate it's an image
        if not media_type.startswith("image/"):
            raise ValueError(f"URL does not point to an image: {media_type}")

        image_data = base64.standard_b64encode(response.content).decode("utf-8")
        return image_data, media_type


def parse_image_input(image: str) -> Tuple[str, str]:
    """Parse image input - either base64 data URI or URL indicator."""
    if image.startswith("data:"):
        # Parse data URI: data:image/png;base64,xxxxx
        match = re.match(r"data:([^;]+);base64,(.+)", image)
        if not match:
            raise ValueError("Invalid base64 data URI format")
        return match.group(2), match.group(1)
    else:
        # It's a URL - we'll fetch it later
        return image, "url"


@app.post("/api/analyze")
async def analyze_design(request: AnalyzeRequest) -> Dict[str, Any]:
    """Analyze a UI design and return structured feedback."""
    settings = get_settings()

    if not settings.anthropic_api_key:
        raise HTTPException(
            status_code=500,
            detail="ANTHROPIC_API_KEY not configured"
        )

    # Process image input
    image_data, media_type = parse_image_input(request.image)

    # If it's a URL, fetch the image
    if media_type == "url":
        try:
            image_data, media_type = await fetch_image_as_base64(image_data)
        except httpx.HTTPError as e:
            raise HTTPException(
                status_code=400,
                detail=f"Failed to fetch image from URL: {str(e)}"
            )
        except ValueError as e:
            raise HTTPException(status_code=400, detail=str(e))

    # Build the prompt
    user_prompt = get_user_prompt(
        design_type=request.design_type,
        audience=request.audience,
        goal=request.goal,
        design_system=request.design_system
    )

    # Call Claude API with vision
    client = anthropic.Anthropic(api_key=settings.anthropic_api_key)

    try:
        message = client.messages.create(
            model=settings.claude_model,
            max_tokens=settings.max_tokens,
            system=SYSTEM_PROMPT,
            messages=[
                {
                    "role": "user",
                    "content": [
                        {
                            "type": "image",
                            "source": {
                                "type": "base64",
                                "media_type": media_type,
                                "data": image_data,
                            },
                        },
                        {
                            "type": "text",
                            "text": user_prompt
                        }
                    ],
                }
            ],
        )
    except anthropic.APIError as e:
        raise HTTPException(
            status_code=502,
            detail=f"Claude API error: {str(e)}"
        )

    # Parse the response
    response_text = message.content[0].text

    try:
        # Try to extract JSON from the response (in case there's extra text)
        json_match = re.search(r'\{[\s\S]*\}', response_text)
        if json_match:
            analysis = json.loads(json_match.group())
        else:
            analysis = json.loads(response_text)
    except json.JSONDecodeError as e:
        raise HTTPException(
            status_code=502,
            detail=f"Failed to parse Claude response as JSON: {str(e)}"
        )

    return analysis


@app.get("/api/health")
async def health_check():
    """Health check endpoint."""
    return {"status": "healthy", "service": "feedback-api"}


# Serve static files
app.mount("/static", StaticFiles(directory="static"), name="static")


@app.get("/")
async def serve_index():
    """Serve the landing page."""
    return FileResponse("static/index.html")


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)

# Feedback - DesignCritic API

AI-powered UI design analysis using Claude's vision capabilities. Upload any screenshot and get expert feedback based on UX research and design principles.

## Quick Start

### 1. Install dependencies

```bash
pip install -r requirements.txt
```

### 2. Set up environment

```bash
cp .env.example .env
# Edit .env and add your ANTHROPIC_API_KEY
```

### 3. Run the server

```bash
uvicorn main:app --reload
```

Open [http://localhost:8000](http://localhost:8000) in your browser.

## API Usage

### POST /api/analyze

Analyze a UI design screenshot.

**Request:**
```json
{
  "image": "https://example.com/screenshot.png",
  "design_type": "landing_page",
  "audience": "B2B SaaS users",
  "goal": "Increase signups"
}
```

The `image` field accepts:
- URL to an image (https://...)
- Base64 data URI (data:image/png;base64,...)

**Response:**
```json
{
  "overall_score": 7.5,
  "summary": "Overall assessment...",
  "strengths": ["Good visual hierarchy", "..."],
  "improvements": [
    {
      "issue": "Low contrast text",
      "severity": "high",
      "suggestion": "Increase contrast to 4.5:1",
      "principle": "WCAG Accessibility"
    }
  ],
  "quick_wins": ["Increase CTA button size", "..."],
  "detailed_analysis": {
    "visual_hierarchy": { "score": 8, "notes": "..." },
    "typography": { "score": 7, "notes": "..." },
    "color_usage": { "score": 6, "notes": "..." },
    "spacing_layout": { "score": 8, "notes": "..." },
    "accessibility": { "score": 5, "notes": "..." },
    "usability": { "score": 7, "notes": "..." }
  }
}
```

### GET /api/health

Health check endpoint.

## Customizing the Prompt

Edit `prompts.py` to customize how Claude analyzes designs. The `SYSTEM_PROMPT` variable contains the instructions that define the AI's behavior and output format.

## Deployment

### Railway

1. Push to GitHub
2. Connect repo to Railway
3. Add `ANTHROPIC_API_KEY` environment variable
4. Deploy

### Vercel (with Python runtime)

1. Push to GitHub
2. Import to Vercel
3. Add `ANTHROPIC_API_KEY` environment variable
4. Deploy

### Docker

```dockerfile
FROM python:3.11-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install -r requirements.txt
COPY . .
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]
```

## Tech Stack

- **Backend**: Python 3.11+ / FastAPI
- **AI**: Claude API (claude-sonnet-4-20250514) with vision
- **Frontend**: Vanilla HTML/CSS/JS

## License

MIT

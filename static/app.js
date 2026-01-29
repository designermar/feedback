// Feedback - DesignCritic Frontend

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => document.querySelectorAll(sel);

// Elements
const uploadArea = $('#uploadArea');
const uploadContent = $('#uploadContent');
const previewContent = $('#previewContent');
const previewImage = $('#previewImage');
const fileInput = $('#fileInput');
const imageUrlInput = $('#imageUrl');
const clearBtn = $('#clearBtn');
const analyzeBtn = $('#analyzeBtn');
const btnText = $('.btn-text');
const btnLoading = $('.btn-loading');
const errorContainer = $('#errorContainer');
const errorMessage = $('#errorMessage');
const dismissError = $('#dismissError');

// Analysis view elements
const demoSection = $('.demo-section');
const heroSection = $('.hero');
const analysisView = $('#analysisView');
const analysisImage = $('#analysisImage');
const newAnalysisBtn = $('#newAnalysisBtn');

// State
let currentImage = null; // base64 or URL

// File upload handling
uploadArea.addEventListener('click', (e) => {
    if (e.target === imageUrlInput || e.target.closest('.url-input-wrapper')) return;
    fileInput.click();
});

fileInput.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (file) handleFile(file);
});

// Drag and drop
uploadArea.addEventListener('dragover', (e) => {
    e.preventDefault();
    uploadArea.classList.add('dragover');
});

uploadArea.addEventListener('dragleave', () => {
    uploadArea.classList.remove('dragover');
});

uploadArea.addEventListener('drop', (e) => {
    e.preventDefault();
    uploadArea.classList.remove('dragover');
    const file = e.dataTransfer.files[0];
    if (file && file.type.startsWith('image/')) {
        handleFile(file);
    }
});

// URL input
imageUrlInput.addEventListener('input', (e) => {
    const url = e.target.value.trim();
    if (url) {
        currentImage = url;
        showPreviewFromUrl(url);
        updateAnalyzeButton();
    }
});

imageUrlInput.addEventListener('click', (e) => {
    e.stopPropagation();
});

// Clear button
clearBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    clearImage();
});

// Analyze button
analyzeBtn.addEventListener('click', analyze);

// Dismiss error
dismissError.addEventListener('click', () => {
    errorContainer.classList.add('hidden');
});

// New analysis button
newAnalysisBtn.addEventListener('click', () => {
    showUploadView();
});

function handleFile(file) {
    if (file.size > 10 * 1024 * 1024) {
        showError('File too large. Maximum size is 10MB.');
        return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
        currentImage = e.target.result; // base64 data URI
        showPreview(currentImage);
        updateAnalyzeButton();
    };
    reader.readAsDataURL(file);
}

function showPreview(src) {
    previewImage.src = src;
    uploadContent.classList.add('hidden');
    previewContent.classList.remove('hidden');
}

function showPreviewFromUrl(url) {
    previewImage.src = url;
    previewImage.onerror = () => {
        previewImage.src = '';
        previewImage.alt = 'Image URL set (preview unavailable)';
    };
    uploadContent.classList.add('hidden');
    previewContent.classList.remove('hidden');
}

function clearImage() {
    currentImage = null;
    previewImage.src = '';
    fileInput.value = '';
    imageUrlInput.value = '';
    uploadContent.classList.remove('hidden');
    previewContent.classList.add('hidden');
    errorContainer.classList.add('hidden');
    updateAnalyzeButton();
}

function showUploadView() {
    analysisView.classList.add('hidden');
    heroSection.classList.remove('hidden');
    demoSection.classList.remove('hidden');
    clearImage();
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function showAnalysisView() {
    heroSection.classList.add('hidden');
    demoSection.classList.add('hidden');
    analysisView.classList.remove('hidden');
    analysisImage.src = currentImage;
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function updateAnalyzeButton() {
    analyzeBtn.disabled = !currentImage;
}

async function analyze() {
    if (!currentImage) return;

    // Show loading state
    btnText.classList.add('hidden');
    btnLoading.classList.remove('hidden');
    analyzeBtn.disabled = true;
    errorContainer.classList.add('hidden');

    const payload = {
        image: currentImage,
        design_type: $('#designType').value,
        audience: $('#audience').value || null,
        goal: $('#goal').value || null
    };

    try {
        const response = await fetch('/api/analyze', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(payload)
        });

        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.detail || 'Analysis failed');
        }

        const data = await response.json();
        renderResults(data);
        showAnalysisView();

    } catch (err) {
        showError(err.message);
    } finally {
        btnText.classList.remove('hidden');
        btnLoading.classList.add('hidden');
        analyzeBtn.disabled = false;
    }
}

function renderResults(data) {
    // Scores
    $('#mainScore .score-number').textContent = data.overall_score;
    $('#usabilityScore').textContent = data.usability_score;
    $('#accessibilityScore').textContent = data.accessibility_score;
    $('#visualScore').textContent = data.visual_design_score;

    // Color-code main score
    const mainScore = $('#mainScore');
    mainScore.className = 'main-score';
    if (data.overall_score >= 80) mainScore.classList.add('score-good');
    else if (data.overall_score >= 60) mainScore.classList.add('score-medium');
    else mainScore.classList.add('score-poor');

    // Summary
    $('#summary').textContent = data.quick_summary;

    // Strengths
    const strengthsList = $('#strengthsList');
    strengthsList.innerHTML = (data.strengths || []).map(s =>
        `<li>${escapeHtml(s)}</li>`
    ).join('');

    // UX Principle Violations
    renderViolations(data.ux_principle_violations || []);

    // Issues by priority
    renderIssues('criticalList', 'criticalSection', data.critical_issues || []);
    renderIssues('highPriorityList', 'highPrioritySection', data.high_priority || []);
    renderIssues('mediumPriorityList', 'mediumPrioritySection', data.medium_priority || []);
    renderIssues('polishList', 'polishSection', data.polish_suggestions || []);

    // Accessibility Audit
    renderAudit('accessibilityAudit', data.accessibility_audit || {});

    // Responsive Check
    renderResponsive(data.responsive_design_check || {});
}

function renderViolations(violations) {
    const container = $('#violationsList');
    const section = $('#violationsSection');

    if (!violations.length) {
        section.classList.add('hidden');
        return;
    }
    section.classList.remove('hidden');

    container.innerHTML = violations.map(v => `
        <div class="violation-card">
            <div class="violation-header">
                <span class="violation-principle">${escapeHtml(v.principle)}</span>
                <span class="effort-tag effort-${v.effort}">${v.effort} effort fix</span>
            </div>
            <p class="violation-definition">${escapeHtml(v.definition)}</p>
            <div class="violation-body">
                <div class="violation-row">
                    <strong>Violation</strong>
                    ${escapeHtml(v.violation)}
                </div>
                <div class="violation-row">
                    <strong>Impact</strong>
                    ${escapeHtml(v.impact)}
                </div>
                <div class="violation-row fix-row">
                    <strong>Fix</strong>
                    ${escapeHtml(v.fix)}
                </div>
            </div>
        </div>
    `).join('');
}

function renderIssues(containerId, sectionId, issues) {
    const container = $(`#${containerId}`);
    const section = $(`#${sectionId}`);

    if (!issues.length) {
        section.classList.add('hidden');
        return;
    }
    section.classList.remove('hidden');

    container.innerHTML = issues.map(issue => `
        <div class="issue-card">
            <div class="issue-header">
                <span class="issue-category">${escapeHtml(issue.category)}</span>
                <span class="effort-tag effort-${issue.effort}">${issue.effort} effort fix</span>
            </div>
            <div class="issue-body">
                <div class="issue-row">
                    <strong>Issue</strong>
                    ${escapeHtml(issue.issue)}
                </div>
                <div class="issue-row">
                    <strong>Impact</strong>
                    ${escapeHtml(issue.impact)}
                </div>
                <div class="issue-row fix-row">
                    <strong>Fix</strong>
                    ${escapeHtml(issue.fix)}
                </div>
                <div class="issue-row research-row">
                    ${escapeHtml(issue.research_basis)}
                </div>
            </div>
        </div>
    `).join('');
}

function renderAudit(containerId, audit) {
    const container = $(`#${containerId}`);
    const labels = {
        keyboard_navigation: 'Keyboard Navigation',
        screen_reader: 'Screen Reader',
        color_contrast: 'Color Contrast',
        semantic_html: 'Semantic HTML',
        focus_indicators: 'Focus Indicators',
        touch_targets: 'Touch Targets',
        motion: 'Motion',
        forms: 'Forms'
    };

    container.innerHTML = Object.entries(labels).map(([key, label]) => {
        const value = audit[key] || 'Not assessed';
        return `
            <div class="audit-item">
                <span class="audit-label">${label}</span>
                <span class="audit-value">${escapeHtml(value)}</span>
            </div>
        `;
    }).join('');
}

function renderResponsive(check) {
    const container = $('#responsiveCheck');
    const issuesContainer = $('#responsiveIssues');

    const breakpoints = {
        mobile_320px: '320px (Mobile)',
        mobile_375px: '375px (Mobile)',
        tablet_768px: '768px (Tablet)',
        desktop_1440px: '1440px (Desktop)'
    };

    container.innerHTML = Object.entries(breakpoints).map(([key, label]) => {
        const value = check[key] || 'Not assessed';
        return `
            <div class="audit-item">
                <span class="audit-label">${label}</span>
                <span class="audit-value">${escapeHtml(value)}</span>
            </div>
        `;
    }).join('');

    // Responsive issues
    const issues = check.issues || [];
    if (issues.length) {
        issuesContainer.innerHTML = `
            <div class="responsive-issues">
                <strong>Issues found:</strong>
                <ul>
                    ${issues.map(i => `<li>${escapeHtml(i)}</li>`).join('')}
                </ul>
            </div>
        `;
    } else {
        issuesContainer.innerHTML = '';
    }
}

function showError(message) {
    errorMessage.textContent = message;
    errorContainer.classList.remove('hidden');
}

function escapeHtml(text) {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

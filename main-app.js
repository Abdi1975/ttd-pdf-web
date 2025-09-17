// main-app.js - Main application logic

// Initialize Fabric handler
const fabricHandler = new FabricHandler();

// Application state
let currentDocument = null;
let pdfDoc = null;
let currentPage = 1;
let signatureMethod = null;
let selectedFormat = 'png';

// Set PDF.js worker
pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';

// Page Navigation
function showPage(pageId) {
    document.querySelectorAll('.page').forEach(page => {
        page.classList.remove('active');
    });
    document.getElementById(pageId).classList.add('active');
}

// Initialize event listeners
function initializeEventListeners() {
    // File upload handling
    document.getElementById('document-file').addEventListener('change', handleFileUpload);
    
    // Drag and drop for document
    const uploadArea = document.querySelector('.upload-area');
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
        const files = e.dataTransfer.files;
        if (files.length > 0) {
            handleFile(files[0]);
        }
    });

    // Continue to editor button
    document.getElementById('continue-to-editor').addEventListener('click', function() {
        showPage('editor-page');
        initializeEditor();
    });

    // Back to upload button
    document.getElementById('back-to-upload').addEventListener('click', function() {
        showPage('upload-page');
    });

    // Format selection
    document.querySelectorAll('.format-option').forEach(option => {
        option.addEventListener('click', function() {
            document.querySelectorAll('.format-option').forEach(opt => opt.classList.remove('active'));
            this.classList.add('active');
            selectedFormat = this.dataset.format;
        });
    });

    // Signature method selection
    document.getElementById('draw-option').addEventListener('click', function() {
        signatureMethod = 'draw';
        updateSignatureOptions();
        document.getElementById('signature-creator').style.display = 'block';
        document.getElementById('signature-uploader').style.display = 'none';
        fabricHandler.initSignatureCanvas();
    });

    document.getElementById('upload-option').addEventListener('click', function() {
        signatureMethod = 'upload';
        updateSignatureOptions();
        document.getElementById('signature-creator').style.display = 'none';
        document.getElementById('signature-uploader').style.display = 'block';
    });

    // Signature controls
    document.getElementById('brush-size').addEventListener('input', function() {
        fabricHandler.setBrushSize(this.value);
    });

    document.getElementById('brush-color').addEventListener('change', function() {
        fabricHandler.setBrushColor(this.value);
    });

    document.getElementById('clear-signature').addEventListener('click', function() {
        fabricHandler.clearSignature();
    });

    document.getElementById('save-signature').addEventListener('click', function() {
        const signature = fabricHandler.saveSignature();
        if (signature) {
            showSignatureSaved();
        } else {
            alert('Please create a signature first!');
        }
    });

    // Upload signature handling
    document.getElementById('signature-file').addEventListener('change', function(e) {
        const file = e.target.files[0];
        if (file) {
            if (file.size > 5 * 1024 * 1024) {
                alert('File terlalu besar. Maksimal 5MB.');
                return;
            }
            
            fabricHandler.processUploadedSignature(file, (signature) => {
                const previewImg = document.getElementById('signature-preview-img');
                previewImg.src = signature;
                document.getElementById('signature-preview').style.display = 'block';
            });
        }
    });

    document.getElementById('confirm-signature').addEventListener('click', function() {
        if (fabricHandler.getCurrentSignature()) {
            showSignatureSaved();
        }
    });

    document.getElementById('change-signature').addEventListener('click', function() {
        document.getElementById('current-signature').style.display = 'none';
        document.getElementById('add-signature').disabled = true;
        if (signatureMethod === 'draw') {
            document.getElementById('signature-creator').style.display = 'block';
        } else {
            document.getElementById('signature-uploader').style.display = 'block';
        }
    });

    // PDF Navigation
    document.getElementById('prev-page').addEventListener('click', function() {
        if (currentPage > 1) {
            currentPage--;
            renderPDFPage(currentPage);
        }
    });

    document.getElementById('next-page').addEventListener('click', function() {
        if (pdfDoc && currentPage < pdfDoc.numPages) {
            currentPage++;
            renderPDFPage(currentPage);
        }
    });

    // Editor controls
    document.getElementById('add-signature').addEventListener('click', () => {
        fabricHandler.addSignatureToDocument();
    });

    document.getElementById('delete-selected').addEventListener('click', function() {
        fabricHandler.deleteSelected();
    });

    // Download functions
    document.getElementById('download-page').addEventListener('click', function() {
        if (fabricHandler.hasDocumentCanvas()) {
            const loading = document.getElementById('loading');
            loading.style.display = 'block';
            
            setTimeout(() => {
                downloadCurrentPage();
                loading.style.display = 'none';
            }, 500);
        }
    });

    document.getElementById('download-all-pages').addEventListener('click', function() {
        if (pdfDoc && pdfDoc.numPages > 1) {
            downloadAllPages();
        } else {
            // For single page documents, just download the current page
            document.getElementById('download-page').click();
        }
    });

    // Add keyboard shortcuts
    document.addEventListener('keydown', function(e) {
        // Delete selected signature with Delete key
        if (e.key === 'Delete' && fabricHandler.hasDocumentCanvas()) {
            fabricHandler.deleteSelected();
        }
        
        // Add signature with Ctrl+A
        if (e.ctrlKey && e.key === 'a' && fabricHandler.getCurrentSignature() && fabricHandler.hasDocumentCanvas()) {
            e.preventDefault();
            fabricHandler.addSignatureToDocument();
        }
        
        // Save with Ctrl+S
        if (e.ctrlKey && e.key === 's') {
            e.preventDefault();
            if (fabricHandler.hasDocumentCanvas()) {
                document.getElementById('download-page').click();
            }
        }
    });
}

function updateSignatureOptions() {
    document.querySelectorAll('.signature-option').forEach(opt => {
        opt.classList.remove('active');
    });
    if (signatureMethod === 'draw') {
        document.getElementById('draw-option').classList.add('active');
    } else if (signatureMethod === 'upload') {
        document.getElementById('upload-option').classList.add('active');
    }
}

function handleFileUpload(e) {
    const file = e.target.files[0];
    if (file) {
        handleFile(file);
    }
}

function handleFile(file) {
    const validTypes = ['image/jpeg', 'image/jpg', 'image/png', 'application/pdf'];
    if (!validTypes.includes(file.type)) {
        alert('Format file tidak didukung. Gunakan JPG, PNG, atau PDF.');
        return;
    }

    if (file.size > 10 * 1024 * 1024) {
        alert('File terlalu besar. Maksimal 10MB.');
        return;
    }

    document.getElementById('file-name').textContent = file.name;
    document.getElementById('current-file').style.display = 'block';
    
    if (file.type === 'application/pdf') {
        loadPDF(file);
    } else {
        loadImage(file);
    }
}

function loadPDF(file) {
    const reader = new FileReader();
    reader.onload = function(e) {
        const typedarray = new Uint8Array(e.target.result);
        
        pdfjsLib.getDocument(typedarray).promise.then(function(pdf) {
            pdfDoc = pdf;
            currentPage = 1;
            currentDocument = 'pdf';
            console.log('PDF loaded successfully');
        });
    };
    reader.readAsArrayBuffer(file);
}

function loadImage(file) {
    const reader = new FileReader();
    reader.onload = function(e) {
        currentDocument = e.target.result;
        console.log('Image loaded successfully');
    };
    reader.readAsDataURL(file);
}

function initializeEditor() {
    if (currentDocument) {
        document.getElementById('document-placeholder').style.display = 'none';
        document.getElementById('document-canvas').style.display = 'block';
        
        fabricHandler.initDocumentCanvas();
        
        if (currentDocument === 'pdf') {
            document.getElementById('pdf-navigation').style.display = 'flex';
            document.getElementById('page-count').textContent = pdfDoc.numPages;
            renderPDFPage(currentPage);
        } else {
            document.getElementById('pdf-navigation').style.display = 'none';
            fabricHandler.loadImageIntoCanvas(currentDocument);
        }
    }
}

function renderPDFPage(pageNum) {
    if (!pdfDoc) return;
    
    const loading = document.getElementById('loading');
    loading.style.display = 'block';
    
    pdfDoc.getPage(pageNum).then(function(page) {
        const scale = 2; // Increased scale for better quality
        const viewport = page.getViewport({ scale: scale });
        
        const canvas = document.createElement('canvas');
        const context = canvas.getContext('2d');
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        
        const renderContext = {
            canvasContext: context,
            viewport: viewport
        };
        
        page.render(renderContext).promise.then(function() {
            const imageData = canvas.toDataURL('image/png', 1.0); // High quality PNG
            
            fabricHandler.loadPDFPage(imageData, viewport).then(() => {
                document.getElementById('page-num').textContent = pageNum;
                loading.style.display = 'none';
            });
        });
    });
}

function showSignatureSaved() {
    document.getElementById('signature-creator').style.display = 'none';
    document.getElementById('signature-uploader').style.display = 'none';
    document.getElementById('current-signature').style.display = 'block';
    document.getElementById('add-signature').disabled = false;
}

function downloadCurrentPage() {
    const filename = `signed-document-page-${currentPage}`;
    
    if (selectedFormat === 'pdf') {
        downloadAsPDF(filename);
    } else if (selectedFormat === 'jpg') {
        fabricHandler.exportAsJPG(filename);
    } else {
        fabricHandler.exportAsPNG(filename);
    }
}

function downloadAsPDF(filename) {
    const { jsPDF } = window.jspdf;
    
    // Get canvas dimensions
    const dimensions = fabricHandler.getCanvasDimensions();
    
    // Calculate PDF dimensions (A4 ratio)
    const pdfWidth = 210; // A4 width in mm
    const pdfHeight = (dimensions.height * pdfWidth) / dimensions.width;
    
    const pdf = new jsPDF({
        orientation: pdfWidth > pdfHeight ? 'landscape' : 'portrait',
        unit: 'mm',
        format: [pdfWidth, pdfHeight]
    });
    
    // Convert canvas to image
    const imgData = fabricHandler.getCanvasImageData('jpeg', 0.9);
    
    // Add image to PDF
    pdf.addImage(imgData, 'JPEG', 0, 0, pdfWidth, pdfHeight);
    
    // Save PDF
    pdf.save(`${filename}.pdf`);
}

async function downloadAllPages() {
    if (!pdfDoc || selectedFormat !== 'pdf') {
        alert('Download all pages only available for PDF format');
        return;
    }

    const loading = document.getElementById('loading');
    loading.style.display = 'block';
    
    try {
        const { jsPDF } = window.jspdf;
        const pdf = new jsPDF();
        let firstPage = true;
        
        for (let pageNum = 1; pageNum <= pdfDoc.numPages; pageNum++) {
            // Render each page
            const page = await pdfDoc.getPage(pageNum);
            const scale = 2;
            const viewport = page.getViewport({ scale: scale });
            
            const canvas = document.createElement('canvas');
            const context = canvas.getContext('2d');
            canvas.width = viewport.width;
            canvas.height = viewport.height;
            
            const renderContext = {
                canvasContext: context,
                viewport: viewport
            };
            
            await page.render(renderContext).promise;
            
            // Calculate PDF dimensions
            const pdfWidth = 210; // A4 width in mm
            const pdfHeight = (viewport.height * pdfWidth) / viewport.width;
            
            if (!firstPage) {
                pdf.addPage([pdfWidth, pdfHeight]);
            } else {
                // Set format for first page
                pdf.internal.pageSize.width = pdfWidth;
                pdf.internal.pageSize.height = pdfHeight;
                firstPage = false;
            }
            
            const imgData = canvas.toDataURL('image/jpeg', 0.9);
            pdf.addImage(imgData, 'JPEG', 0, 0, pdfWidth, pdfHeight);
        }
        
        pdf.save('signed-document-all-pages.pdf');
    } catch (error) {
        console.error('Error downloading all pages:', error);
        alert('Error occurred while downloading all pages');
    } finally {
        loading.style.display = 'none';
    }
}

// Initialize the application
document.addEventListener('DOMContentLoaded', function() {
    initializeEventListeners();
    fabricHandler.enableTouchSupport();
    console.log('PDF Signature Pro - Two Page Layout loaded and ready!');
});
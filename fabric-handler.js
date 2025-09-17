// fabric-handler.js - Handles all Fabric.js related functionality

class FabricHandler {
    constructor() {
        this.signatureCanvas = null;
        this.documentCanvas = null;
        this.currentSignature = null;
    }

    // Initialize signature canvas with transparency
    initSignatureCanvas() {
        if (this.signatureCanvas) {
            this.signatureCanvas.dispose();
        }
        this.signatureCanvas = new fabric.Canvas('signature-canvas', {
            isDrawingMode: true,
            backgroundColor: 'transparent'
        });
        
        // Set canvas background to white for visibility during drawing
        this.signatureCanvas.backgroundColor = 'white';
        this.signatureCanvas.renderAll();
        
        this.signatureCanvas.freeDrawingBrush.width = 2;
        this.signatureCanvas.freeDrawingBrush.color = '#000000';
    }

    // Update brush size
    setBrushSize(size) {
        if (this.signatureCanvas) {
            this.signatureCanvas.freeDrawingBrush.width = parseInt(size);
        }
    }

    // Update brush color
    setBrushColor(color) {
        if (this.signatureCanvas) {
            this.signatureCanvas.freeDrawingBrush.color = color;
        }
    }

    // Clear signature canvas
    clearSignature() {
        if (this.signatureCanvas) {
            this.signatureCanvas.clear();
            this.signatureCanvas.backgroundColor = 'white';
            this.signatureCanvas.renderAll();
        }
    }

    // Save signature from canvas
    saveSignature() {
        if (this.signatureCanvas && this.signatureCanvas.getObjects().length > 0) {
            this.signatureCanvas.backgroundColor = 'transparent';
            this.signatureCanvas.renderAll();
            
            this.currentSignature = this.signatureCanvas.toDataURL({
                format: 'png',
                backgroundColor: 'transparent',
                quality: 1,
                multiplier: 2
            });
            
            return this.currentSignature;
        }
        return null;
    }

    // Process uploaded signature with transparency optimization
    processUploadedSignature(file, callback) {
        const reader = new FileReader();
        reader.onload = (e) => {
            const img = new Image();
            img.onload = () => {
                const canvas = document.createElement('canvas');
                const ctx = canvas.getContext('2d');
                
                canvas.width = img.width;
                canvas.height = img.height;
                
                ctx.clearRect(0, 0, canvas.width, canvas.height);
                ctx.drawImage(img, 0, 0);
                
                this.currentSignature = canvas.toDataURL('image/png');
                callback(this.currentSignature);
            };
            img.src = e.target.result;
        };
        reader.readAsDataURL(file);
    }

    // Initialize document canvas
    initDocumentCanvas() {
        if (this.documentCanvas) {
            this.documentCanvas.dispose();
        }
        this.documentCanvas = new fabric.Canvas('document-canvas', {
            selection: true,
            preserveObjectStacking: true
        });
    }

    // Load PDF page into document canvas
    loadPDFPage(imageData, viewport) {
        return new Promise((resolve) => {
            fabric.Image.fromURL(imageData, (img) => {
                this.documentCanvas.clear();
                
                // Don't compress the canvas, maintain original size
                this.documentCanvas.setDimensions({
                    width: viewport.width,
                    height: viewport.height
                });
                
                img.set({
                    selectable: false,
                    evented: false,
                    lockMovementX: true,
                    lockMovementY: true
                });
                
                this.documentCanvas.add(img);
                this.documentCanvas.renderAll();
                resolve();
            });
        });
    }

    // Load image into document canvas
    loadImageIntoCanvas(imageData) {
        fabric.Image.fromURL(imageData, (img) => {
            console.log('Image loaded into canvas:', img.width, 'x', img.height);
            
            // Calculate dimensions to maintain quality without compression
            const maxWidth = 800;
            const maxHeight = 600;
            
            let scale = 1;
            if (img.width > maxWidth) {
                scale = maxWidth / img.width;
            }
            if (img.height * scale > maxHeight) {
                scale = maxHeight / img.height;
            }

            // Maintain high quality even when scaling
            const finalWidth = img.width * scale;
            const finalHeight = img.height * scale;

            img.scale(scale);
            img.set({
                selectable: false,
                evented: false,
                lockMovementX: true,
                lockMovementY: true
            });
            
            this.documentCanvas.setDimensions({
                width: finalWidth,
                height: finalHeight
            });
            
            this.documentCanvas.clear();
            this.documentCanvas.add(img);
            this.documentCanvas.renderAll();
            
            console.log('Canvas dimensions set to:', finalWidth, 'x', finalHeight);
        }, {
            crossOrigin: 'anonymous'
        });
    }

    // Add signature to document with improved transparency
    addSignatureToDocument() {
        if (!this.currentSignature || !this.documentCanvas) return;
        
        fabric.Image.fromURL(this.currentSignature, (signatureImg) => {
            signatureImg.set({
                left: 100,
                top: 100,
                scaleX: 0.4, // Slightly larger default size
                scaleY: 0.4,
                selectable: true,
                evented: true,
                hasControls: true,
                hasBorders: true,
                transparentCorners: false,
                cornerColor: '#4299e1', // Updated to match dark theme
                cornerStrokeColor: '#1a202c',
                borderColor: '#4299e1',
                borderScaleFactor: 2,
                cornerSize: 12,
                borderOpacityWhenMoving: 0.8
            });
            
            this.documentCanvas.add(signatureImg);
            this.documentCanvas.setActiveObject(signatureImg);
            this.documentCanvas.renderAll();
        }, {
            crossOrigin: 'anonymous'
        });
    }

    // Delete selected object
    deleteSelected() {
        const activeObject = this.documentCanvas.getActiveObject();
        if (activeObject && activeObject.type === 'image' && activeObject !== this.documentCanvas.getObjects()[0]) {
            this.documentCanvas.remove(activeObject);
            this.documentCanvas.renderAll();
        }
    }

    // Export canvas as PNG
    exportAsPNG(filename, multiplier = 2) {
        const dataURL = this.documentCanvas.toDataURL({
            format: 'png',
            quality: 1,
            multiplier: multiplier,
            backgroundColor: 'white'
        });
        
        const link = document.createElement('a');
        link.download = `${filename}.png`;
        link.href = dataURL;
        link.click();
    }

    // Export canvas as JPG
    exportAsJPG(filename, multiplier = 2) {
        const dataURL = this.documentCanvas.toDataURL({
            format: 'jpeg',
            quality: 0.9,
            multiplier: multiplier,
            backgroundColor: 'white'
        });
        
        const link = document.createElement('a');
        link.download = `${filename}.jpg`;
        link.href = dataURL;
        link.click();
    }

    // Get canvas data for PDF export
    getCanvasImageData(format = 'jpeg', quality = 0.9) {
        return this.documentCanvas.toDataURL(`image/${format}`, quality);
    }

    // Get canvas dimensions
    getCanvasDimensions() {
        return {
            width: this.documentCanvas.width,
            height: this.documentCanvas.height
        };
    }

    // Add touch support for mobile devices
    enableTouchSupport() {
        if ('ontouchstart' in window && this.documentCanvas) {
            this.documentCanvas.on('touch:gesture', function(e) {
                e.e.preventDefault();
                e.e.stopPropagation();
            });
        }
    }

    // Get current signature
    getCurrentSignature() {
        return this.currentSignature;
    }

    // Set current signature
    setCurrentSignature(signature) {
        this.currentSignature = signature;
    }

    // Check if signature canvas has content
    hasSignatureContent() {
        return this.signatureCanvas && this.signatureCanvas.getObjects().length > 0;
    }

    // Check if document canvas exists
    hasDocumentCanvas() {
        return this.documentCanvas !== null;
    }
}
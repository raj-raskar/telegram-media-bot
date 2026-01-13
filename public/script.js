// public/script.js
document.addEventListener('DOMContentLoaded', function () {
    const form = document.getElementById('uploadForm');
    const mediaInput = document.getElementById('mediaFiles');
    const captionInput = document.getElementById('caption');
    const charCount = document.getElementById('charCount');
    const uploadBtn = document.getElementById('uploadBtn');
    const progressSection = document.getElementById('progressSection');
    const progressBar = document.getElementById('progressBar');
    const progressPercent = document.getElementById('progressPercent');
    const uploadDetails = document.getElementById('uploadDetails');
    const statusAlert = document.getElementById('statusAlert');
    const fileList = document.getElementById('fileList');

    // Character counter for caption
    captionInput.addEventListener('input', function () {
        const length = this.value.length;
        charCount.textContent = `${length}/1024`;
        charCount.className = length > 1024 ? 'text-danger' : '';
    });

    // File selection handler
    mediaInput.addEventListener('change', function () {
        updateFileList();
        validateForm();
    });

    // Form submission
    form.addEventListener('submit', async function (e) {
        e.preventDefault();

        if (!validateForm()) {
            return;
        }

        // Disable UI during upload
        setUploadState(true);
        showProgress(true);
        showStatus('', '');

        try {
            const formData = new FormData();
            const files = Array.from(mediaInput.files);

            // Add files to FormData
            files.forEach(file => {
                formData.append('media', file);
            });

            // Add caption
            formData.append('caption', captionInput.value);

            // Create XMLHttpRequest for progress tracking
            const xhr = new XMLHttpRequest();

            // Progress tracking
            xhr.upload.addEventListener('progress', function (e) {
                if (e.lengthComputable) {
                    const percentComplete = Math.round((e.loaded / e.total) * 100);
                    updateProgress(percentComplete, `Uploading: ${formatBytes(e.loaded)} / ${formatBytes(e.total)}`);
                }
            });

            // Handle completion
            xhr.addEventListener('load', function () {
                if (xhr.status === 200) {
                    const response = JSON.parse(xhr.responseText);
                    // In the xhr load event handler, replace the success response section:
                    if (response.success) {
                        let successMessage = '';

                        switch (response.type) {
                            case 'text':
                                successMessage = `✅ Text message sent successfully!`;
                                break;
                            case 'photo':
                                successMessage = `✅ Photo uploaded successfully!`;
                                break;
                            case 'video':
                                successMessage = `✅ Video uploaded successfully!`;
                                break;
                            case 'media_group':
                                successMessage = `✅ ${files.length} files uploaded successfully!`;
                                break;
                            default:
                                successMessage = `✅ Message sent successfully!`;
                        }

                        showStatus(
                            `${successMessage} Message ID: ${response.messageId}`,
                            'success',
                            true // Keep visible
                        );
                        showMessageLink(response.messageLink);
                        form.reset();
                        updateFileList();
                    } else {
                        showStatus(`❌ ${response.error}`, 'danger');
                    }
                } else {
                    showStatus(`❌ Upload failed (HTTP ${xhr.status})`, 'danger');
                }
                setUploadState(false);
                showProgress(false);
            });

            // Handle errors
            xhr.addEventListener('error', function () {
                showStatus('❌ Network error - please try again', 'danger');
                setUploadState(false);
                showProgress(false);
            });

            // Handle timeout (30 seconds)
            xhr.timeout = 30000;
            xhr.addEventListener('timeout', function () {
                showStatus('❌ Upload timeout - please try again', 'warning');
                setUploadState(false);
                showProgress(false);
            });

            // Send request
            xhr.open('POST', '/api/upload');
            xhr.send(formData);

        } catch (error) {
            console.error('Upload error:', error);
            showStatus('❌ Unexpected error occurred', 'danger');
            setUploadState(false);
            showProgress(false);
        }
    });

    // Helper functions
    // Replace the validateForm function completely:
    function validateForm() {
        const files = mediaInput.files;
        const caption = captionInput.value.trim();
        let isValid = true;
        let errorMessage = '';

        // Allow all three combinations
        if (files.length === 0 && caption.length === 0) {
            errorMessage = 'Please add files, caption, or both';
            isValid = false;
        }

        // Only validate files if they exist
        if (files.length > 0) {
            if (files.length > 10) {
                errorMessage = 'Maximum 10 files allowed';
                isValid = false;
            }

            let totalSize = 0;
            for (const file of files) {
                // Check file type
                if (!file.type.startsWith('image/') && !file.type.startsWith('video/')) {
                    errorMessage = `Invalid file type: ${file.name}. Only images and videos allowed.`;
                    isValid = false;
                    break;
                }

                // Check individual sizes
                if (file.type.startsWith('image/') && file.size > 10 * 1024 * 1024) {
                    errorMessage = `Image ${file.name} exceeds 10MB limit`;
                    isValid = false;
                    break;
                }

                if (file.type.startsWith('video/') && file.size > 50 * 1024 * 1024) {
                    errorMessage = `Video ${file.name} exceeds 50MB limit`;
                    isValid = false;
                    break;
                }

                totalSize += file.size;
            }

            // Check total size
            if (totalSize > 90 * 1024 * 1024) {
                errorMessage = `Total size (${formatBytes(totalSize)}) exceeds 90MB limit`;
                isValid = false;
            }
        }

        // Always check caption length if provided
        if (caption.length > 1024) {
            errorMessage = 'Caption exceeds 1024 character limit';
            isValid = false;
        }

        // Update button state
        uploadBtn.disabled = !isValid;

        // Show error if any
        if (!isValid && errorMessage) {
            showStatus(`⚠️ ${errorMessage}`, 'warning');
        } else {
            hideStatus();
        }

        return isValid;
    }

    // Add this new function to show appropriate status messages:
    function showStatus(message, type, isPermanent = false) {
        if (!message) {
            statusAlert.classList.add('d-none');
            return;
        }

        statusAlert.textContent = message;
        statusAlert.className = `alert alert-${type} d-block`;
        statusAlert.classList.remove('d-none');

        // Auto-hide success messages after 5 seconds unless permanent
        if (type === 'success' && !isPermanent) {
            setTimeout(() => {
                if (statusAlert.classList.contains('alert-success')) {
                    statusAlert.classList.add('d-none');
                }
            }, 5000);
        }
    }

    // function updateFileList() {
    //     const files = mediaInput.files;
    //     fileList.innerHTML = '';

    //     if (files.length === 0) {
    //         fileList.innerHTML = '<span class="text-muted">No files selected</span>';
    //         return;
    //     }

    //     let totalSize = 0;
    //     const fileItems = [];

    //     for (const file of files) {
    //         totalSize += file.size;
    //         const icon = file.type.startsWith('image/') ? '🖼️' : '🎬';
    //         fileItems.push(`
    //             <div class="d-flex justify-content-between align-items-center small py-1 border-bottom">
    //                 <span>${icon} ${file.name}</span>
    //                 <span class="text-muted">${formatBytes(file.size)}</span>
    //             </div>
    //         `);
    //     }

    //     fileList.innerHTML = `
    //         <div class="small">
    //             ${fileItems.join('')}
    //             <div class="d-flex justify-content-between align-items-center py-1 fw-semibold">
    //                 <span>Total (${files.length} file${files.length > 1 ? 's' : ''})</span>
    //                 <span>${formatBytes(totalSize)}</span>
    //             </div>
    //         </div>
    //     `;
    // }

    // Replace the updateFileList function:
    function updateFileList() {
        const files = mediaInput.files;
        const caption = captionInput.value.trim();
        fileList.innerHTML = '';

        // Show what will be sent
        const summary = [];

        if (files.length > 0) {
            summary.push(`📁 ${files.length} file${files.length > 1 ? 's' : ''}`);
        }

        if (caption.length > 0) {
            summary.push(`📝 ${caption.length} characters`);
        }

        if (summary.length === 0) {
            fileList.innerHTML = `
      <div class="alert alert-warning small mb-0">
        <i class="bi bi-exclamation-triangle me-2"></i>
        Please add files, text, or both to send.
      </div>
    `;
            return;
        }

        // Show summary
        fileList.innerHTML = `
    <div class="alert alert-info small mb-2">
      <i class="bi bi-info-circle me-2"></i>
      Sending: ${summary.join(' + ')}
    </div>
  `;

        // Only show file details if files exist
        if (files.length > 0) {
            let totalSize = 0;
            const fileItems = [];

            for (const file of files) {
                totalSize += file.size;
                const icon = file.type.startsWith('image/') ? '🖼️' : '🎬';
                const typeBadge = file.type.startsWith('image/')
                    ? '<span class="badge bg-success bg-opacity-25 text-success ms-2">Image</span>'
                    : '<span class="badge bg-primary bg-opacity-25 text-primary ms-2">Video</span>';

                fileItems.push(`
        <div class="d-flex justify-content-between align-items-center small py-1 border-bottom">
          <div>
            ${icon} ${file.name}
            ${typeBadge}
          </div>
          <span class="text-muted">${formatBytes(file.size)}</span>
        </div>
      `);
            }

            fileList.innerHTML += `
      <div class="small border rounded p-2 bg-light">
        ${fileItems.join('')}
        <div class="d-flex justify-content-between align-items-center py-1 fw-semibold">
          <span>Total (${files.length} file${files.length > 1 ? 's' : ''})</span>
          <span>${formatBytes(totalSize)}</span>
        </div>
      </div>
    `;
        }

        // Validate form after updating
        validateForm();
    }

    // Update the setUploadState function:
    function setUploadState(isUploading) {
        uploadBtn.disabled = isUploading;
        mediaInput.disabled = isUploading;
        captionInput.disabled = isUploading;

        if (isUploading) {
            uploadBtn.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Sending...';
            uploadBtn.classList.add('disabled');
        } else {
            uploadBtn.innerHTML = '<i class="bi bi-send me-2"></i>Send to Telegram';
            uploadBtn.classList.remove('disabled');
            validateForm(); // Re-validate after upload
        }
    }

    // Update form reset handler
    form.addEventListener('reset', function () {
        setTimeout(() => {
            updateFileList();
            validateForm();
            hideStatus();
        }, 0);
    });

    // Auto-validate on input changes
    mediaInput.addEventListener('change', function () {
        updateFileList();
        validateForm();
    });

    captionInput.addEventListener('input', function () {
        const length = this.value.length;
        charCount.textContent = `${length}/1024`;
        charCount.className = length > 1024 ? 'text-danger' : '';
        updateFileList(); // Update summary to show character count
    });

    function showProgress(show) {
        progressSection.classList.toggle('d-none', !show);
        if (!show) {
            updateProgress(0, '');
        }
    }

    function updateProgress(percent, details) {
        progressBar.style.width = `${percent}%`;
        progressBar.setAttribute('aria-valuenow', percent);
        progressPercent.textContent = `${percent}%`;
        uploadDetails.textContent = details;
    }

    function showStatus(message, type) {
        if (!message) {
            statusAlert.classList.add('d-none');
            return;
        }

        statusAlert.textContent = message;
        statusAlert.className = `alert alert-${type} d-block`;
        statusAlert.classList.remove('d-none');
    }

    function hideStatus() {
        statusAlert.classList.add('d-none');
    }

    function showMessageLink(link) {
        fileList.innerHTML = `
            <div class="alert alert-success d-flex align-items-center">
                <i class="bi bi-link-45deg fs-4 me-3"></i>
                <div>
                    <strong>Message Link:</strong><br>
                    <a href="${link}" target="_blank" class="text-break">${link}</a>
                    <div class="mt-1 small text-muted">
                        Send this link to the bot via DM to delete the message
                    </div>
                </div>
            </div>
        `;
    }

    function formatBytes(bytes, decimals = 2) {
        if (bytes === 0) return '0 Bytes';
        const k = 1024;
        const dm = decimals < 0 ? 0 : decimals;
        const sizes = ['Bytes', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
    }
});
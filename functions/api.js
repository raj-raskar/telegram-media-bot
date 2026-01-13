// functions/api.js
import { sendMediaToTelegram, deleteTelegramMessage } from './telegram-api.js';

const MAX_FILES = 10;
const MAX_TOTAL_SIZE = 90 * 1024 * 1024; // 90MB (safe under 100MB Cloudflare limit)[citation:4]
const MAX_VIDEO_SIZE = 50 * 1024 * 1024;
const MAX_IMAGE_SIZE = 10 * 1024 * 1024;
const CAPTION_LIMIT = 1024;

// Allowed MIME types for Telegram media messages[citation:6]
const ALLOWED_IMAGE_TYPES = [
  'image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/bmp', 'image/webp'
];

const ALLOWED_VIDEO_TYPES = [
  'video/mp4', 'video/mpeg', 'video/quicktime', 'video/x-msvideo',
  'video/x-ms-wmv', 'video/webm'
];

export async function handleUpload(request, env) {
  try {
    // Parse multipart form data
    const formData = await request.formData();
    const files = formData.getAll('media');
    const caption = formData.get('caption') || '';
    
    // Validation
    const validationResult = validateUpload(files, caption);
    if (!validationResult.valid) {
      return Response.json(
        { success: false, error: validationResult.error },
        { status: 400 }
      );
    }
    
    // Upload to Telegram
    const telegramResult = await sendMediaToTelegram(files, caption, env);
    
    if (telegramResult.success) {
      return Response.json({
        success: true,
        message: 'Media uploaded successfully!',
        messageId: telegramResult.messageId,
        messageLink: telegramResult.messageLink
      });
    } else {
      return Response.json({
        success: false,
        error: telegramResult.error || 'Telegram upload failed'
      }, { status: 500 });
    }
    
  } catch (error) {
    console.error('Upload error:', error);
    return Response.json(
      { success: false, error: 'Server error processing upload' },
      { status: 500 }
    );
  }
}

export async function handleDeleteRequest(request, env) {
  try {
    const { messageLink } = await request.json();
    
    if (!messageLink) {
      return Response.json(
        { success: false, error: 'Message link is required' },
        { status: 400 }
      );
    }
    
    // Extract message ID from Telegram message link
    const messageId = extractMessageIdFromLink(messageLink);
    if (!messageId) {
      return Response.json(
        { success: false, error: 'Invalid message link format' },
        { status: 400 }
      );
    }
    
    // Delete message via Telegram API[citation:3]
    const deleteResult = await deleteTelegramMessage(messageId, env);
    
    if (deleteResult.success) {
      return Response.json({
        success: true,
        message: 'Message deleted successfully'
      });
    } else {
      return Response.json({
        success: false,
        error: deleteResult.error || 'Failed to delete message'
      }, { status: 500 });
    }
    
  } catch (error) {
    console.error('Delete error:', error);
    return Response.json(
      { success: false, error: 'Server error processing delete request' },
      { status: 500 }
    );
  }
}

function validateUpload(files, caption) {
  // Allow all three combinations: text+media, media only, text only
  if ((!files || files.length === 0) && !caption.trim()) {
    return { valid: false, error: 'Either files or caption is required' };
  }
  
  // Only validate files if they exist
  if (files && files.length > 0) {
    // File count validation
    if (files.length > MAX_FILES) {
      return { valid: false, error: `Maximum ${MAX_FILES} files allowed` };
    }
    
    let totalSize = 0;
    
    for (const file of files) {
      // Check file type
      if (!ALLOWED_IMAGE_TYPES.includes(file.type) && 
          !ALLOWED_VIDEO_TYPES.includes(file.type)) {
        return { valid: false, error: `Invalid file type: ${file.type}. Only images and videos allowed.` };
      }
      
      // Check individual file size
      if (ALLOWED_IMAGE_TYPES.includes(file.type) && file.size > MAX_IMAGE_SIZE) {
        return { valid: false, error: `Image ${file.name} exceeds ${MAX_IMAGE_SIZE/1024/1024}MB limit` };
      }
      
      if (ALLOWED_VIDEO_TYPES.includes(file.type) && file.size > MAX_VIDEO_SIZE) {
        return { valid: false, error: `Video ${file.name} exceeds ${MAX_VIDEO_SIZE/1024/1024}MB limit` };
      }
      
      totalSize += file.size;
    }
    
    // Check total size
    if (totalSize > MAX_TOTAL_SIZE) {
      return { valid: false, error: `Total upload size (${(totalSize/1024/1024).toFixed(2)}MB) exceeds ${MAX_TOTAL_SIZE/1024/1024}MB limit` };
    }
  }
  
  // Always validate caption length if provided
  if (caption.length > CAPTION_LIMIT) {
    return { valid: false, error: `Caption must be ${CAPTION_LIMIT} characters or less` };
  }
  
  return { valid: true };
}

function extractMessageIdFromLink(link) {
  // Parse Telegram message links like https://t.me/c/CHAT_ID/MESSAGE_ID
  const match = link.match(/\/c\/(-?\d+)\/(\d+)$/);
  return match ? match[2] : null;
}
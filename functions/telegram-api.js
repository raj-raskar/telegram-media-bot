// functions/telegram-api.js
const TELEGRAM_API_URL = 'https://api.telegram.org/bot';

// Add this helper function for better error messages
function getTelegramErrorDescription(error) {
  const errorMessages = {
    '400': 'Bad request - check your input',
    '401': 'Invalid bot token',
    '403': 'Bot is not a group admin',
    '429': 'Rate limit exceeded - try again later',
    'ECONNREFUSED': 'Cannot connect to Telegram API',
    'ENOTFOUND': 'Network error - check your connection'
  };

  if (error.message) {
    for (const [key, message] of Object.entries(errorMessages)) {
      if (error.message.includes(key)) {
        return message;
      }
    }
  }

  return error.description || 'Unknown error occurred';
}


export async function sendMediaToTelegram(files, caption, env) {
  try {
    // CASE 1: Text-only message (no files)
    if (!files || files.length === 0) {
      const response = await fetch(
        `${TELEGRAM_API_URL}${env.TELEGRAM_BOT_TOKEN}/sendMessage`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            chat_id: env.TELEGRAM_GROUP_ID,
            text: caption || '(Empty message)', // Handle empty text case
            parse_mode: 'HTML'
          })
        }
      );

      const result = await response.json();

      if (result.ok) {
        const messageId = result.result.message_id;
        const chatId = env.TELEGRAM_GROUP_ID.toString().replace('-100', '');

        return {
          success: true,
          messageId: messageId,
          messageLink: `https://t.me/c/${chatId}/${messageId}`,
          type: 'text'
        };
      } else {
        return {
          success: false,
          error: result.description || 'Telegram API error'
        };
      }
    }

    // CASE 2: Media with optional caption
    const formData = new FormData();
    const media = [];

    files.forEach((file, index) => {
      const isImage = file.type.startsWith('image/');
      const mediaType = isImage ? 'photo' : 'video';

      media.push({
        type: mediaType,
        media: `attach://file${index}`,
        caption: index === 0 ? (caption || undefined) : undefined
      });

      formData.append(`file${index}`, file, file.name);
    });

    formData.append('chat_id', env.TELEGRAM_GROUP_ID);
    formData.append('media', JSON.stringify(media));

    const response = await fetch(
      `${TELEGRAM_API_URL}${env.TELEGRAM_BOT_TOKEN}/sendMediaGroup`,
      {
        method: 'POST',
        body: formData
      }
    );

    const result = await response.json();

    if (result.ok) {
      const messageId = result.result[0]?.message_id;
      const chatId = env.TELEGRAM_GROUP_ID.toString().replace('-100', '');

      return {
        success: true,
        messageId: messageId,
        messageLink: `https://t.me/c/${chatId}/${messageId}`,
        type: files.length === 1 ? (files[0].type.startsWith('image/') ? 'photo' : 'video') : 'media_group'
      };
    } else {
      return {
        success: false,
        error: result.description || 'Telegram API error'
      };
    }

  } catch (error) {
    console.error('Telegram API error:', error);
    return {
      success: false,
      error: getTelegramErrorDescription(error)
    };
  }
}

export async function deleteTelegramMessage(messageId, env) {
  try {
    // Use deleteMessage method for bots[citation:3]
    const response = await fetch(
      `${TELEGRAM_API_URL}${env.TELEGRAM_BOT_TOKEN}/deleteMessage`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: env.TELEGRAM_GROUP_ID,
          message_id: parseInt(messageId)
        })
      }
    );

    const result = await response.json();

    if (result.ok) {
      return { success: true };
    } else {
      // Handle specific Telegram errors[citation:3]
      let errorMessage = 'Failed to delete message';
      if (result.description?.includes('MESSAGE_DELETE_FORBIDDEN')) {
        errorMessage = 'You cannot delete this message (might be a service message)';
      } else if (result.description?.includes('MESSAGE_ID_INVALID')) {
        errorMessage = 'Message not found or already deleted';
      }

      return {
        success: false,
        error: errorMessage
      };
    }

  } catch (error) {
    console.error('Telegram API error:', error);
    return {
      success: false,
      error: getTelegramErrorDescription(error)
    };
  }
}
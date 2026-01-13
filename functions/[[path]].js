// functions/[[path]].js
import { handleUpload, handleDeleteRequest } from './api.js';

export async function onRequest(context) {
  const { request, env } = context;
  const url = new URL(request.url);
  
  // Handle different endpoints
  if (url.pathname === '/api/upload' && request.method === 'POST') {
    return handleUpload(request, env);
  }
  
  if (url.pathname === '/api/delete' && request.method === 'POST') {
    return handleDeleteRequest(request, env);
  }
  
  // Serve static files for root path
  if (url.pathname === '/' || url.pathname.startsWith('/public/')) {
    return context.next();
  }
  
  return new Response('Not Found', { status: 404 });
}
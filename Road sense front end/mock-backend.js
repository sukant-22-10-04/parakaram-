// mock-backend.js — client-side fetch interceptor to simulate backend responses
(function(){
  const originalFetch = window.fetch.bind(window);
  function jsonResponse(obj, status=200){
    return new Response(JSON.stringify(obj), {status, headers: {'Content-Type': 'application/json'}});
  }

  window.fetch = async (input, init={}) => {
    const url = typeof input === 'string' ? input : (input && input.url) || '';
    const method = (init && init.method) || 'GET';

    try {
      // Let absolute external URLs pass through (CDNs, external APIs)
      if (/^https?:\/\//i.test(url)) return originalFetch(input, init);

      // Authentication endpoints
      if (url.includes('/login')) return jsonResponse({ success: true, token: 'fake-token', user: { email: 'user@example.com', name: 'Demo Operator' } });
      if (url.includes('/send-otp')) return jsonResponse({ success: true, otp_sent: true });
      if (url.includes('/verify-otp')) return jsonResponse({ success: true, verified: true });
      if (url.includes('/register')) return jsonResponse({ success: true, id: 'demo-id' });

      // Voice agent
      if (url.includes('/voice-agent')) return jsonResponse({ reply: 'Mocked voice agent response.' });

      // Contracts, analysis, frames, and generic API endpoints — return reasonable defaults
      if (url.includes('/contracts') || url.includes('/api/') || url.includes('/extract-video-frames') || url.includes('/quality') || url.includes('/depth-analysis')) {
        return jsonResponse([]);
      }

      // GPS and location endpoints
      if (url.includes('/gps') || url.includes('/location')) {
        return jsonResponse({ locations: [], latest: null });
      }

      if (url.includes('/damages')) return jsonResponse([]);

      // Download endpoints — return a small blob so code expecting a download doesn't fail
      if (url.includes('/download-latest-video')) {
        const blob = new Blob(['FAKE_VIDEO_CONTENT'], { type: 'video/mp4' });
        return new Response(blob, { status: 200 });
      }

      // Fallback: return empty object
      return jsonResponse({});
    } catch (err) {
      return Promise.reject(err);
    }
  };

  // Intercept location.assign for known backend download routes to avoid navigation errors
  try {
    const originalAssign = window.location.assign.bind(window.location);
    window.location.assign = (url) => {
      if (typeof url === 'string' && url.includes('/api/download-latest-video')) {
        const blob = new Blob(['FAKE_VIDEO_CONTENT'], { type: 'video/mp4' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = 'latest-video.mp4';
        document.body.appendChild(a);
        a.click();
        a.remove();
        console.info('Mocked download for', url);
      } else {
        originalAssign(url);
      }
    };
  } catch (e) {
    // ignore if assignment override not permitted
  }

})();

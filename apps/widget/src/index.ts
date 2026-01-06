/**
 * ChatLive Widget - Embeddable Chat Widget
 * 
 * This is the main entry point for the widget.
 * It can be embedded via a single script tag:
 * 
 * <script src="https://chat.example.com/widget.js" data-widget-key="YOUR_KEY"></script>
 */

import { ChatWidget } from './widget';
import { initCrypto } from './crypto';

// Initialize crypto support
initCrypto();

// Auto-initialize when script loads
// Wait for DOM to be ready before initializing
(function() {
  const initWidget = () => {
    // Wait for document.body to be available
    if (!document.body) {
      if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initWidget);
        return;
      }
      // Fallback: try again after a short delay
      setTimeout(initWidget, 100);
      return;
    }

    const script = document.currentScript as HTMLScriptElement;
    const widgetKey = script?.getAttribute('data-widget-key') || 
                      document.querySelector('script[data-widget-key]')?.getAttribute('data-widget-key');

    if (!widgetKey) {
      console.error('ChatLive: widget-key is required');
      return;
    }

    // Get widget URL from script src or default
    const scriptSrc = script?.src || '';
    // Remove query parameters and path, keep only origin
    let widgetUrl = scriptSrc.replace(/\/widget\.js.*$/, '').replace(/\?.*$/, '');
    // If still contains path, extract just the origin
    try {
      const url = new URL(widgetUrl || window.location.href);
      widgetUrl = `${url.protocol}//${url.host}`;
    } catch (e) {
      widgetUrl = window.location.origin;
    }

    // Allow overriding API/socket origins (useful when hosting sockets separately)
    const apiUrlOverride = script?.getAttribute('data-api-url') || undefined;
    const socketUrlOverride = script?.getAttribute('data-socket-url') || undefined;

    const apiUrl = apiUrlOverride || widgetUrl;
    const socketUrl = socketUrlOverride || widgetUrl;

    // Initialize widget
    const widget = new ChatWidget({
      widgetKey,
      apiUrl,
      socketUrl,
    });

    // Make widget available globally for manual control
    (window as any).ChatLive = widget;
  };

  // Start initialization
  initWidget();
})();

export { ChatWidget } from './widget';






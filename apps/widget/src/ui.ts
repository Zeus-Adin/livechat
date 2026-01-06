/**
 * Widget UI - Chat interface implementation
 * Creates and manages the chat bubble and chat window
 */

export interface WidgetUIConfig {
  onOpen: () => void;
  onClose: () => void;
  onSendMessage: (message: string) => void;
  onTyping: (typing: boolean) => void;
}

export interface Message {
  id: string;
  senderType: 'visitor' | 'operator' | 'system' | 'ai';
  content: string;
  encrypted?: boolean;
  aiConfidence?: number;
  createdAt: Date;
}

export class WidgetUI {
  private config: WidgetUIConfig;
  private container: HTMLDivElement | null = null;
  private bubble: HTMLDivElement | null = null;
  private window: HTMLDivElement | null = null;
  private isOpen = false;
  private messages: Message[] = [];
  private typingTimeout: number | null = null;
  private operatorPresent: boolean = false;

  constructor(config: WidgetUIConfig) {
    this.config = config;
    this.createBubble();
    this.createWindow();
  }

  /**
   * Create chat bubble button
   */
  private createBubble() {
    // Wait for DOM to be ready
    const appendBubble = () => {
      // More robust check - ensure body exists and is ready
      if (!document.body || !document.body.parentNode) {
        // If body doesn't exist yet, wait for it
        if (document.readyState === 'loading') {
          document.addEventListener('DOMContentLoaded', appendBubble);
          return;
        }
        // Fallback: try again after a short delay
        setTimeout(appendBubble, 50);
        return;
      }

      // Double-check body is still available
      if (!document.body) {
        setTimeout(appendBubble, 50);
        return;
      }

      this.bubble = document.createElement('div');
      this.bubble.id = 'chatlive-bubble';
      this.bubble.innerHTML = `
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
        </svg>
      `;
      this.bubble.style.cssText = `
        position: fixed;
        bottom: 20px;
        right: 20px;
        width: 60px;
        height: 60px;
        background: #007bff;
        color: white;
        border-radius: 50%;
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        box-shadow: 0 4px 12px rgba(0,0,0,0.15);
        z-index: 9999;
        transition: transform 0.2s;
      `;
      this.bubble.addEventListener('click', () => this.open());
      this.bubble.addEventListener('mouseenter', () => {
        if (this.bubble) this.bubble.style.transform = 'scale(1.1)';
      });
      this.bubble.addEventListener('mouseleave', () => {
        if (this.bubble) this.bubble.style.transform = 'scale(1)';
      });
      
      // Final safety check before appending
      if (document.body && document.body.parentNode) {
        document.body.appendChild(this.bubble);
      } else {
        console.warn('ChatLive: document.body not available, retrying...');
        setTimeout(appendBubble, 100);
      }
    };

    appendBubble();
  }

  /**
   * Create chat window
   */
  private createWindow() {
    // Wait for DOM to be ready
    const appendWindow = () => {
      // More robust check
      if (!document.body || !document.body.parentNode) {
        if (document.readyState === 'loading') {
          document.addEventListener('DOMContentLoaded', appendWindow);
          return;
        }
        setTimeout(appendWindow, 50);
        return;
      }

      // Double-check body is still available
      if (!document.body) {
        setTimeout(appendWindow, 50);
        return;
      }

      this.window = document.createElement('div');
      this.window.id = 'chatlive-window';
      this.window.style.cssText = `
        position: fixed;
        bottom: 90px;
        right: 20px;
        width: 380px;
        height: 600px;
        max-height: 80vh;
        background: white;
        border-radius: 12px;
        box-shadow: 0 8px 32px rgba(0,0,0,0.2);
        display: none;
        flex-direction: column;
        z-index: 10000;
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      `;
    this.window.innerHTML = `
      <div style="padding: 16px; border-bottom: 1px solid #eee; display: flex; justify-content: space-between; align-items: center;">
        <div style="display: flex; align-items: center; gap: 8px;">
          <h3 style="margin: 0; font-size: 18px; font-weight: 600;">Chat Support</h3>
          <span id="chatlive-operator-indicator" style="display: block; padding: 4px 8px; background: #9ca3af; color: white; border-radius: 12px; font-size: 11px; font-weight: 500;">Agent Offline</span>
        </div>
        <button id="chatlive-close" style="background: none; border: none; font-size: 24px; cursor: pointer; color: #666;">&times;</button>
      </div>
      <div id="chatlive-messages" style="flex: 1; overflow-y: auto; padding: 16px; display: flex; flex-direction: column; gap: 12px;"></div>
      <div id="chatlive-typing" style="padding: 0 16px; color: #666; font-size: 14px; display: none;">Agent is typing...</div>
      <div style="padding: 16px; border-top: 1px solid #eee; display: flex; gap: 8px;">
        <input id="chatlive-input" type="text" placeholder="Type a message..." style="flex: 1; padding: 12px; border: 1px solid #ddd; border-radius: 8px; font-size: 14px;">
        <button id="chatlive-send" style="padding: 12px 24px; background: #007bff; color: white; border: none; border-radius: 8px; cursor: pointer; font-size: 14px; font-weight: 600;">Send</button>
      </div>
    `;

    // Event listeners
    const closeBtn = this.window.querySelector('#chatlive-close');
    closeBtn?.addEventListener('click', () => this.close());

    const sendBtn = this.window.querySelector('#chatlive-send');
    const input = this.window.querySelector('#chatlive-input') as HTMLInputElement;
    
      sendBtn?.addEventListener('click', () => {
        if (input?.value.trim()) {
          this.config.onSendMessage(input.value.trim());
          input.value = '';
        }
      });

      input?.addEventListener('keypress', (e) => {
        if (e.key === 'Enter' && input.value.trim()) {
          this.config.onSendMessage(input.value.trim());
          input.value = '';
        }
      });

      input?.addEventListener('input', () => {
        this.config.onTyping(true);
        if (this.typingTimeout) {
          clearTimeout(this.typingTimeout);
        }
        this.typingTimeout = window.setTimeout(() => {
          this.config.onTyping(false);
        }, 1000);
      });

      // Final safety check before appending
      if (document.body && document.body.parentNode) {
        document.body.appendChild(this.window);
      } else {
        console.warn('ChatLive: document.body not available for window, retrying...');
        setTimeout(appendWindow, 100);
      }
    };

    appendWindow();
  }

  /**
   * Open chat window
   */
  public open() {
    if (this.window) {
      this.window.style.display = 'flex';
      this.isOpen = true;
      if (this.bubble) this.bubble.style.display = 'none';
      // Disable input until conversation is ready
      this.disableInput();
      this.config.onOpen();
    }
  }

  /**
   * Close chat window
   */
  public close() {
    if (this.window) {
      this.window.style.display = 'none';
      this.isOpen = false;
      if (this.bubble) this.bubble.style.display = 'flex';
      this.config.onClose();
    }
  }

  /**
   * Add message to chat
   */
  public addMessage(message: Message) {
    // Check for duplicates by ID or content
    const isDuplicate = this.messages.some(
      (msg) => msg.id === message.id || 
      (msg.content === message.content && 
       msg.senderType === message.senderType &&
       Math.abs(msg.createdAt.getTime() - message.createdAt.getTime()) < 5000) // Within 5 seconds
    );
    
    if (!isDuplicate) {
      this.messages.push(message);
      this.renderMessages();
    }
  }

  /**
   * Replace a temporary message with the real one
   * Returns the temp message ID if replaced, null otherwise
   */
  public replaceTempMessage(content: string, realId: string): string | null {
    // Find temp message with matching content (sent recently)
    const now = Date.now();
    const tempMessageIndex = this.messages.findIndex(
      (msg) => msg.id.startsWith('temp_') &&
      msg.content === content &&
      msg.senderType === 'visitor' &&
      (now - msg.createdAt.getTime()) < 10000 // Within 10 seconds
    );

    if (tempMessageIndex !== -1) {
      const tempId = this.messages[tempMessageIndex].id;
      // Replace temp message with real one
      this.messages[tempMessageIndex] = {
        ...this.messages[tempMessageIndex],
        id: realId,
      };
      this.renderMessages();
      return tempId;
    }
    return null;
  }

  /**
   * Check if a message already exists
   */
  public hasMessage(id: string, content: string): boolean {
    return this.messages.some(
      (msg) => msg.id === id || 
      (msg.content === content && 
       Math.abs(msg.createdAt.getTime() - Date.now()) < 5000)
    );
  }

  /**
   * Clear all messages
   */
  public clearMessages() {
    this.messages = [];
    this.renderMessages();
  }

  /**
   * Render messages
   */
  private renderMessages() {
    const messagesContainer = this.window?.querySelector('#chatlive-messages');
    if (!messagesContainer) return;

    messagesContainer.innerHTML = '';

    this.messages.forEach((msg) => {
      const messageEl = document.createElement('div');
      // For user: operator messages on LEFT, user messages on RIGHT
      const isVisitor = msg.senderType === 'visitor';
      messageEl.style.cssText = `
        align-self: ${isVisitor ? 'flex-end' : 'flex-start'};
        max-width: 75%;
        padding: 10px 14px;
        background: ${isVisitor ? '#007bff' : '#f0f0f0'};
        color: ${isVisitor ? 'white' : '#333'};
        border-radius: 18px;
        font-size: 14px;
        line-height: 1.4;
      `;
      
      let content = msg.content;
      if (msg.encrypted) {
        content = '🔒 ' + content;
      }
      if (msg.senderType === 'ai') {
        content = '🤖 ' + content;
      }
      
      messageEl.textContent = content;
      messagesContainer.appendChild(messageEl);
      messagesContainer.scrollTop = messagesContainer.scrollHeight;
    });
  }

  /**
   * Show operator typing indicator
   */
  public showOperatorTyping(typing: boolean) {
    const typingEl = this.window?.querySelector('#chatlive-typing');
    if (typingEl) {
      (typingEl as HTMLElement).style.display = typing ? 'block' : 'none';
    }
  }

  /**
   * Set connection status
   */
  public setConnectionStatus(status: 'connected' | 'disconnected' | 'connecting') {
    // Update UI to show connection status
    const header = this.window?.querySelector('h3');
    if (header) {
      const statusText = status === 'connected' ? '' : ` (${status})`;
      header.textContent = 'Chat Support' + statusText;
    }
  }

  /**
   * Set operator presence indicator
   */
  public setOperatorPresent(present: boolean) {
    this.operatorPresent = present;
    const indicator = this.window?.querySelector('#chatlive-operator-indicator') as HTMLElement;
    if (indicator) {
      indicator.style.display = 'block'; // Always show the indicator
      if (present) {
        indicator.textContent = 'Agent Online';
        indicator.style.background = '#48bb78';
      } else {
        indicator.textContent = 'Agent Offline';
        indicator.style.background = '#9ca3af';
      }
    }
  }

  /**
   * Show error message
   */
  public showError(message: string) {
    // Only show error if it's not the "waiting" message
    if (message.includes('wait for conversation')) {
      // Update the placeholder instead
      const input = this.window?.querySelector('#chatlive-input') as HTMLInputElement;
      if (input) {
        input.placeholder = message;
      }
      return;
    }
    // Add error message to chat
    this.addMessage({
      id: `error_${Date.now()}`,
      senderType: 'system',
      content: `⚠️ ${message}`,
      createdAt: new Date(),
    });
  }

  /**
   * Clear error messages
   */
  public clearError() {
    // Remove system messages
    this.messages = this.messages.filter(msg => msg.senderType !== 'system');
    this.renderMessages();
  }

  /**
   * Enable input field
   */
  public enableInput() {
    const input = this.window?.querySelector('#chatlive-input') as HTMLInputElement;
    const sendBtn = this.window?.querySelector('#chatlive-send') as HTMLButtonElement;
    if (input) {
      input.disabled = false;
      input.placeholder = 'Type a message...';
    }
    if (sendBtn) {
      sendBtn.disabled = false;
    }
  }

  /**
   * Disable input field
   */
  public disableInput(placeholderMessage?: string) {
    const input = this.window?.querySelector('#chatlive-input') as HTMLInputElement;
    const sendBtn = this.window?.querySelector('#chatlive-send') as HTMLButtonElement;
    if (input) {
      input.disabled = true;
      input.placeholder = placeholderMessage || 'Please wait for conversation to start...';
    }
    if (sendBtn) {
      sendBtn.disabled = true;
    }
  }

  /**
   * Check if window is open
   */
  public getWindowOpen(): boolean {
    return this.isOpen;
  }

  /**
   * Mark message as sent (remove temp ID)
   */
  public markMessageSent(messageId: string) {
    // In a real implementation, update the message ID
    // For now, we'll just log it
    console.log('Message sent:', messageId);
  }

  /**
   * Destroy widget UI
   */
  public destroy() {
    if (this.bubble) {
      this.bubble.remove();
      this.bubble = null;
    }
    if (this.window) {
      this.window.remove();
      this.window = null;
    }
  }
}






/**
 * Storage - LocalStorage wrapper for widget state
 * Persists session, visitor ID, and conversation ID
 */

export class Storage {
  private prefix = 'chatlive_';

  /**
   * Get or create session ID
   */
  public getSessionId(): string {
    let sessionId = localStorage.getItem(this.prefix + 'sessionId');
    if (!sessionId) {
      sessionId = `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      localStorage.setItem(this.prefix + 'sessionId', sessionId);
    }
    return sessionId;
  }

  /**
   * Save visitor ID
   */
  public saveVisitorId(visitorId: string): void {
    localStorage.setItem(this.prefix + 'visitorId', visitorId);
  }

  /**
   * Get visitor ID
   */
  public getVisitorId(): string | null {
    return localStorage.getItem(this.prefix + 'visitorId');
  }

  /**
   * Save conversation ID
   */
  public saveConversationId(conversationId: string): void {
    localStorage.setItem(this.prefix + 'conversationId', conversationId);
  }

  /**
   * Get conversation ID
   */
  public getConversationId(): string | null {
    return localStorage.getItem(this.prefix + 'conversationId');
  }

  /**
   * Clear all stored data
   */
  public clear(): void {
    const keys = Object.keys(localStorage);
    keys.forEach((key) => {
      if (key.startsWith(this.prefix)) {
        localStorage.removeItem(key);
      }
    });
  }
}






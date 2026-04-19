// Chrome Extension Types
// Basic type declarations for Chrome APIs

declare global {
  namespace chrome {
    namespace runtime {
      function getURL(path: string): string;
      function openOptionsPage(): Promise<void>;
      const onInstalled: {
        addListener(callback: (details: { reason: string }) => void): void;
      };
      const onMessage: {
        addListener(
          callback: (
            message: any,
            sender: any,
            sendResponse: (response?: any) => void
          ) => boolean | void
        ): void;
      };
      function sendMessage(message: any): Promise<any>;
    }

    namespace offscreen {
      function createDocument(options: {
        url: string;
        reasons: string[];
        justification: string;
      }): Promise<void>;
    }

    namespace storage {
      namespace local {
        function get(keys: string[]): Promise<Record<string, any>>;
        function set(items: Record<string, any>): Promise<void>;
      }
      namespace sync {
        function get(keys: string[]): Promise<Record<string, any>>;
        function set(items: Record<string, any>): Promise<void>;
        function remove(keys: string[]): Promise<void>;
      }
      const onChanged: {
        addListener(
          callback: (
            changes: Record<string, { oldValue?: any; newValue?: any }>,
            namespace: string
          ) => void
        ): void;
      };
    }

    namespace tabs {
      function create(options: {
        url: string;
        active?: boolean;
      }): Promise<{ id: number }>;
      function get(tabId: number): Promise<{ url?: string }>;
      function sendMessage(tabId: number, message: any): Promise<void>;
      const onActivated: {
        addListener(callback: (activeInfo: { tabId: number }) => void): void;
      };
    }

    namespace alarms {
      function create(name: string, options: { periodInMinutes: number }): void;
      const onAlarm: {
        addListener(callback: (alarm: { name: string }) => void): void;
      };
    }

    namespace action {
      const onClicked: {
        addListener(callback: (tab: { id?: number }) => void): void;
      };
    }
  }
}

export {};

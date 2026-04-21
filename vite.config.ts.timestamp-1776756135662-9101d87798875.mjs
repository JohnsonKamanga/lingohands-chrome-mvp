// vite.config.ts
import { defineConfig } from "file:///C:/Users/CYRUS%20JUMBE%20THINDWA/Documents/Cyrus/Projects/LingoHands/web_mvp/node_modules/vite/dist/node/index.js";
import { crx } from "file:///C:/Users/CYRUS%20JUMBE%20THINDWA/Documents/Cyrus/Projects/LingoHands/web_mvp/node_modules/@crxjs/vite-plugin/dist/index.mjs";
import react from "file:///C:/Users/CYRUS%20JUMBE%20THINDWA/Documents/Cyrus/Projects/LingoHands/web_mvp/node_modules/@vitejs/plugin-react/dist/index.js";

// manifest.json
var manifest_default = {
  manifest_version: 3,
  name: "LingoHands MVP",
  version: "1.0.0",
  description: "Sign language recognition and avatar rendering for Google Meet",
  permissions: [
    "storage",
    "offscreen",
    "alarms"
  ],
  host_permissions: [
    "https://meet.google.com/*"
  ],
  background: {
    service_worker: "src/background/service-worker.ts",
    type: "module"
  },
  content_scripts: [
    {
      matches: ["https://meet.google.com/*"],
      js: ["src/content/index.ts"],
      type: "module"
    }
  ],
  action: {
    default_popup: "src/ui/popup/index.html",
    default_title: "LingoHands"
  },
  options_page: "src/ui/options/index.html",
  web_accessible_resources: [
    {
      resources: [
        "assets/*",
        "*.glb",
        "animations/*"
      ],
      matches: ["https://meet.google.com/*"]
    }
  ],
  icons: {
    "16": "icons/icon16.png",
    "48": "icons/icon48.png",
    "128": "icons/icon128.png"
  }
};

// vite.config.ts
var vite_config_default = defineConfig({
  plugins: [react(), crx({ manifest: manifest_default })],
  worker: {
    format: "es"
  },
  optimizeDeps: {
    exclude: ["@mediapipe/tasks-vision", "onnxruntime-web"]
  },
  build: {
    target: "es2022",
    rollupOptions: {
      input: {
        popup: "src/ui/popup/index.html",
        options: "src/ui/options/index.html",
        installer: "src/ui/installer/index.html",
        offscreen: "src/ui/offscreen/keep-alive.html",
        avatar_test: "avatar-test.html"
      },
      output: {}
    },
    chunkSizeWarningLimit: 1e3
  }
});
export {
  vite_config_default as default
};
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsidml0ZS5jb25maWcudHMiLCAibWFuaWZlc3QuanNvbiJdLAogICJzb3VyY2VzQ29udGVudCI6IFsiY29uc3QgX192aXRlX2luamVjdGVkX29yaWdpbmFsX2Rpcm5hbWUgPSBcIkM6XFxcXFVzZXJzXFxcXENZUlVTIEpVTUJFIFRISU5EV0FcXFxcRG9jdW1lbnRzXFxcXEN5cnVzXFxcXFByb2plY3RzXFxcXExpbmdvSGFuZHNcXFxcd2ViX212cFwiO2NvbnN0IF9fdml0ZV9pbmplY3RlZF9vcmlnaW5hbF9maWxlbmFtZSA9IFwiQzpcXFxcVXNlcnNcXFxcQ1lSVVMgSlVNQkUgVEhJTkRXQVxcXFxEb2N1bWVudHNcXFxcQ3lydXNcXFxcUHJvamVjdHNcXFxcTGluZ29IYW5kc1xcXFx3ZWJfbXZwXFxcXHZpdGUuY29uZmlnLnRzXCI7Y29uc3QgX192aXRlX2luamVjdGVkX29yaWdpbmFsX2ltcG9ydF9tZXRhX3VybCA9IFwiZmlsZTovLy9DOi9Vc2Vycy9DWVJVUyUyMEpVTUJFJTIwVEhJTkRXQS9Eb2N1bWVudHMvQ3lydXMvUHJvamVjdHMvTGluZ29IYW5kcy93ZWJfbXZwL3ZpdGUuY29uZmlnLnRzXCI7aW1wb3J0IHsgZGVmaW5lQ29uZmlnIH0gZnJvbSAndml0ZSc7XHJcbmltcG9ydCB7IGNyeCB9IGZyb20gJ0Bjcnhqcy92aXRlLXBsdWdpbic7XHJcbmltcG9ydCByZWFjdCBmcm9tICdAdml0ZWpzL3BsdWdpbi1yZWFjdCc7XHJcbmltcG9ydCBtYW5pZmVzdCBmcm9tICcuL21hbmlmZXN0Lmpzb24nIHdpdGggeyB0eXBlOiAnanNvbicgfTtcclxuXHJcbmV4cG9ydCBkZWZhdWx0IGRlZmluZUNvbmZpZyh7XHJcbiAgcGx1Z2luczogW3JlYWN0KCksIGNyeCh7IG1hbmlmZXN0IH0pXSxcclxuICB3b3JrZXI6IHsgXHJcbiAgICBmb3JtYXQ6ICdlcycgXHJcbiAgfSxcclxuICBvcHRpbWl6ZURlcHM6IHtcclxuICAgIGV4Y2x1ZGU6IFsnQG1lZGlhcGlwZS90YXNrcy12aXNpb24nLCAnb25ueHJ1bnRpbWUtd2ViJ10sXHJcbiAgfSxcclxuICBidWlsZDoge1xyXG4gICAgdGFyZ2V0OiAnZXMyMDIyJyxcclxuICAgIHJvbGx1cE9wdGlvbnM6IHtcclxuICAgICAgaW5wdXQ6IHtcclxuICAgICAgICBwb3B1cDogJ3NyYy91aS9wb3B1cC9pbmRleC5odG1sJyxcclxuICAgICAgICBvcHRpb25zOiAnc3JjL3VpL29wdGlvbnMvaW5kZXguaHRtbCcsXHJcbiAgICAgICAgaW5zdGFsbGVyOiAnc3JjL3VpL2luc3RhbGxlci9pbmRleC5odG1sJyxcclxuICAgICAgICBvZmZzY3JlZW46ICdzcmMvdWkvb2Zmc2NyZWVuL2tlZXAtYWxpdmUuaHRtbCcsXHJcbiAgICAgICAgYXZhdGFyX3Rlc3Q6ICdhdmF0YXItdGVzdC5odG1sJyxcclxuICAgICAgfSxcclxuICAgICAgb3V0cHV0OiB7fVxyXG4gICAgfSxcclxuICAgIGNodW5rU2l6ZVdhcm5pbmdMaW1pdDogMTAwMCxcclxuICB9LFxyXG59KTtcclxuIiwgIntcclxuICBcIm1hbmlmZXN0X3ZlcnNpb25cIjogMyxcclxuICBcIm5hbWVcIjogXCJMaW5nb0hhbmRzIE1WUFwiLFxyXG4gIFwidmVyc2lvblwiOiBcIjEuMC4wXCIsXHJcbiAgXCJkZXNjcmlwdGlvblwiOiBcIlNpZ24gbGFuZ3VhZ2UgcmVjb2duaXRpb24gYW5kIGF2YXRhciByZW5kZXJpbmcgZm9yIEdvb2dsZSBNZWV0XCIsXHJcbiAgXCJwZXJtaXNzaW9uc1wiOiBbXHJcbiAgICBcInN0b3JhZ2VcIixcclxuICAgIFwib2Zmc2NyZWVuXCIsXHJcbiAgICBcImFsYXJtc1wiXHJcbiAgXSxcclxuICBcImhvc3RfcGVybWlzc2lvbnNcIjogW1xyXG4gICAgXCJodHRwczovL21lZXQuZ29vZ2xlLmNvbS8qXCJcclxuICBdLFxyXG4gIFwiYmFja2dyb3VuZFwiOiB7XHJcbiAgICBcInNlcnZpY2Vfd29ya2VyXCI6IFwic3JjL2JhY2tncm91bmQvc2VydmljZS13b3JrZXIudHNcIixcclxuICAgIFwidHlwZVwiOiBcIm1vZHVsZVwiXHJcbiAgfSxcclxuICBcImNvbnRlbnRfc2NyaXB0c1wiOiBbXHJcbiAgICB7XHJcbiAgICAgIFwibWF0Y2hlc1wiOiBbXCJodHRwczovL21lZXQuZ29vZ2xlLmNvbS8qXCJdLFxyXG4gICAgICBcImpzXCI6IFtcInNyYy9jb250ZW50L2luZGV4LnRzXCJdLFxyXG4gICAgICBcInR5cGVcIjogXCJtb2R1bGVcIlxyXG4gICAgfVxyXG4gIF0sXHJcbiAgXCJhY3Rpb25cIjoge1xyXG4gICAgXCJkZWZhdWx0X3BvcHVwXCI6IFwic3JjL3VpL3BvcHVwL2luZGV4Lmh0bWxcIixcclxuICAgIFwiZGVmYXVsdF90aXRsZVwiOiBcIkxpbmdvSGFuZHNcIlxyXG4gIH0sXHJcbiAgXCJvcHRpb25zX3BhZ2VcIjogXCJzcmMvdWkvb3B0aW9ucy9pbmRleC5odG1sXCIsXHJcbiAgXCJ3ZWJfYWNjZXNzaWJsZV9yZXNvdXJjZXNcIjogW1xyXG4gICAge1xyXG4gICAgICBcInJlc291cmNlc1wiOiBbXHJcbiAgICAgICAgXCJhc3NldHMvKlwiLFxyXG4gICAgICAgIFwiKi5nbGJcIixcclxuICAgICAgICBcImFuaW1hdGlvbnMvKlwiXHJcbiAgICAgIF0sXHJcbiAgICAgIFwibWF0Y2hlc1wiOiBbXCJodHRwczovL21lZXQuZ29vZ2xlLmNvbS8qXCJdXHJcbiAgICB9XHJcbiAgXSxcclxuICBcImljb25zXCI6IHtcclxuICAgIFwiMTZcIjogXCJpY29ucy9pY29uMTYucG5nXCIsXHJcbiAgICBcIjQ4XCI6IFwiaWNvbnMvaWNvbjQ4LnBuZ1wiLFxyXG4gICAgXCIxMjhcIjogXCJpY29ucy9pY29uMTI4LnBuZ1wiXHJcbiAgfVxyXG59XHJcbiJdLAogICJtYXBwaW5ncyI6ICI7QUFBOFosU0FBUyxvQkFBb0I7QUFDM2IsU0FBUyxXQUFXO0FBQ3BCLE9BQU8sV0FBVzs7O0FDRmxCO0FBQUEsRUFDRSxrQkFBb0I7QUFBQSxFQUNwQixNQUFRO0FBQUEsRUFDUixTQUFXO0FBQUEsRUFDWCxhQUFlO0FBQUEsRUFDZixhQUFlO0FBQUEsSUFDYjtBQUFBLElBQ0E7QUFBQSxJQUNBO0FBQUEsRUFDRjtBQUFBLEVBQ0Esa0JBQW9CO0FBQUEsSUFDbEI7QUFBQSxFQUNGO0FBQUEsRUFDQSxZQUFjO0FBQUEsSUFDWixnQkFBa0I7QUFBQSxJQUNsQixNQUFRO0FBQUEsRUFDVjtBQUFBLEVBQ0EsaUJBQW1CO0FBQUEsSUFDakI7QUFBQSxNQUNFLFNBQVcsQ0FBQywyQkFBMkI7QUFBQSxNQUN2QyxJQUFNLENBQUMsc0JBQXNCO0FBQUEsTUFDN0IsTUFBUTtBQUFBLElBQ1Y7QUFBQSxFQUNGO0FBQUEsRUFDQSxRQUFVO0FBQUEsSUFDUixlQUFpQjtBQUFBLElBQ2pCLGVBQWlCO0FBQUEsRUFDbkI7QUFBQSxFQUNBLGNBQWdCO0FBQUEsRUFDaEIsMEJBQTRCO0FBQUEsSUFDMUI7QUFBQSxNQUNFLFdBQWE7QUFBQSxRQUNYO0FBQUEsUUFDQTtBQUFBLFFBQ0E7QUFBQSxNQUNGO0FBQUEsTUFDQSxTQUFXLENBQUMsMkJBQTJCO0FBQUEsSUFDekM7QUFBQSxFQUNGO0FBQUEsRUFDQSxPQUFTO0FBQUEsSUFDUCxNQUFNO0FBQUEsSUFDTixNQUFNO0FBQUEsSUFDTixPQUFPO0FBQUEsRUFDVDtBQUNGOzs7QUR2Q0EsSUFBTyxzQkFBUSxhQUFhO0FBQUEsRUFDMUIsU0FBUyxDQUFDLE1BQU0sR0FBRyxJQUFJLEVBQUUsMkJBQVMsQ0FBQyxDQUFDO0FBQUEsRUFDcEMsUUFBUTtBQUFBLElBQ04sUUFBUTtBQUFBLEVBQ1Y7QUFBQSxFQUNBLGNBQWM7QUFBQSxJQUNaLFNBQVMsQ0FBQywyQkFBMkIsaUJBQWlCO0FBQUEsRUFDeEQ7QUFBQSxFQUNBLE9BQU87QUFBQSxJQUNMLFFBQVE7QUFBQSxJQUNSLGVBQWU7QUFBQSxNQUNiLE9BQU87QUFBQSxRQUNMLE9BQU87QUFBQSxRQUNQLFNBQVM7QUFBQSxRQUNULFdBQVc7QUFBQSxRQUNYLFdBQVc7QUFBQSxRQUNYLGFBQWE7QUFBQSxNQUNmO0FBQUEsTUFDQSxRQUFRLENBQUM7QUFBQSxJQUNYO0FBQUEsSUFDQSx1QkFBdUI7QUFBQSxFQUN6QjtBQUNGLENBQUM7IiwKICAibmFtZXMiOiBbXQp9Cg==

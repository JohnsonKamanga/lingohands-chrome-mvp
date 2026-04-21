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
        offscreen: "src/ui/offscreen/keep-alive.html"
      },
      output: {
        manualChunks: {
          "vendor-three": ["three"],
          "vendor-react": ["react", "react-dom"],
          "vendor-mediapipe": ["@mediapipe/tasks-vision"]
        }
      }
    }
  }
});
export {
  vite_config_default as default
};
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsidml0ZS5jb25maWcudHMiLCAibWFuaWZlc3QuanNvbiJdLAogICJzb3VyY2VzQ29udGVudCI6IFsiY29uc3QgX192aXRlX2luamVjdGVkX29yaWdpbmFsX2Rpcm5hbWUgPSBcIkM6XFxcXFVzZXJzXFxcXENZUlVTIEpVTUJFIFRISU5EV0FcXFxcRG9jdW1lbnRzXFxcXEN5cnVzXFxcXFByb2plY3RzXFxcXExpbmdvSGFuZHNcXFxcd2ViX212cFwiO2NvbnN0IF9fdml0ZV9pbmplY3RlZF9vcmlnaW5hbF9maWxlbmFtZSA9IFwiQzpcXFxcVXNlcnNcXFxcQ1lSVVMgSlVNQkUgVEhJTkRXQVxcXFxEb2N1bWVudHNcXFxcQ3lydXNcXFxcUHJvamVjdHNcXFxcTGluZ29IYW5kc1xcXFx3ZWJfbXZwXFxcXHZpdGUuY29uZmlnLnRzXCI7Y29uc3QgX192aXRlX2luamVjdGVkX29yaWdpbmFsX2ltcG9ydF9tZXRhX3VybCA9IFwiZmlsZTovLy9DOi9Vc2Vycy9DWVJVUyUyMEpVTUJFJTIwVEhJTkRXQS9Eb2N1bWVudHMvQ3lydXMvUHJvamVjdHMvTGluZ29IYW5kcy93ZWJfbXZwL3ZpdGUuY29uZmlnLnRzXCI7aW1wb3J0IHsgZGVmaW5lQ29uZmlnIH0gZnJvbSAndml0ZSc7XHJcbmltcG9ydCB7IGNyeCB9IGZyb20gJ0Bjcnhqcy92aXRlLXBsdWdpbic7XHJcbmltcG9ydCByZWFjdCBmcm9tICdAdml0ZWpzL3BsdWdpbi1yZWFjdCc7XHJcbmltcG9ydCBtYW5pZmVzdCBmcm9tICcuL21hbmlmZXN0Lmpzb24nIHdpdGggeyB0eXBlOiAnanNvbicgfTtcclxuXHJcbmV4cG9ydCBkZWZhdWx0IGRlZmluZUNvbmZpZyh7XHJcbiAgcGx1Z2luczogW3JlYWN0KCksIGNyeCh7IG1hbmlmZXN0IH0pXSxcclxuICB3b3JrZXI6IHsgXHJcbiAgICBmb3JtYXQ6ICdlcycgXHJcbiAgfSxcclxuICBvcHRpbWl6ZURlcHM6IHtcclxuICAgIGV4Y2x1ZGU6IFsnQG1lZGlhcGlwZS90YXNrcy12aXNpb24nLCAnb25ueHJ1bnRpbWUtd2ViJ10sXHJcbiAgfSxcclxuICBidWlsZDoge1xyXG4gICAgdGFyZ2V0OiAnZXMyMDIyJyxcclxuICAgIHJvbGx1cE9wdGlvbnM6IHtcclxuICAgICAgaW5wdXQ6IHtcclxuICAgICAgICBwb3B1cDogJ3NyYy91aS9wb3B1cC9pbmRleC5odG1sJyxcclxuICAgICAgICBvcHRpb25zOiAnc3JjL3VpL29wdGlvbnMvaW5kZXguaHRtbCcsXHJcbiAgICAgICAgaW5zdGFsbGVyOiAnc3JjL3VpL2luc3RhbGxlci9pbmRleC5odG1sJyxcclxuICAgICAgICBvZmZzY3JlZW46ICdzcmMvdWkvb2Zmc2NyZWVuL2tlZXAtYWxpdmUuaHRtbCcsXHJcbiAgICAgIH0sXHJcbiAgICAgIG91dHB1dDoge1xyXG4gICAgICAgIG1hbnVhbENodW5rczoge1xyXG4gICAgICAgICAgJ3ZlbmRvci10aHJlZSc6IFsndGhyZWUnXSxcclxuICAgICAgICAgICd2ZW5kb3ItcmVhY3QnOiBbJ3JlYWN0JywgJ3JlYWN0LWRvbSddLFxyXG4gICAgICAgICAgJ3ZlbmRvci1tZWRpYXBpcGUnOiBbJ0BtZWRpYXBpcGUvdGFza3MtdmlzaW9uJ10sXHJcbiAgICAgICAgfVxyXG4gICAgICB9XHJcbiAgICB9LFxyXG4gIH0sXHJcbn0pO1xyXG4iLCAie1xyXG4gIFwibWFuaWZlc3RfdmVyc2lvblwiOiAzLFxyXG4gIFwibmFtZVwiOiBcIkxpbmdvSGFuZHMgTVZQXCIsXHJcbiAgXCJ2ZXJzaW9uXCI6IFwiMS4wLjBcIixcclxuICBcImRlc2NyaXB0aW9uXCI6IFwiU2lnbiBsYW5ndWFnZSByZWNvZ25pdGlvbiBhbmQgYXZhdGFyIHJlbmRlcmluZyBmb3IgR29vZ2xlIE1lZXRcIixcclxuICBcInBlcm1pc3Npb25zXCI6IFtcclxuICAgIFwic3RvcmFnZVwiLFxyXG4gICAgXCJvZmZzY3JlZW5cIixcclxuICAgIFwiYWxhcm1zXCJcclxuICBdLFxyXG4gIFwiaG9zdF9wZXJtaXNzaW9uc1wiOiBbXHJcbiAgICBcImh0dHBzOi8vbWVldC5nb29nbGUuY29tLypcIlxyXG4gIF0sXHJcbiAgXCJiYWNrZ3JvdW5kXCI6IHtcclxuICAgIFwic2VydmljZV93b3JrZXJcIjogXCJzcmMvYmFja2dyb3VuZC9zZXJ2aWNlLXdvcmtlci50c1wiLFxyXG4gICAgXCJ0eXBlXCI6IFwibW9kdWxlXCJcclxuICB9LFxyXG4gIFwiY29udGVudF9zY3JpcHRzXCI6IFtcclxuICAgIHtcclxuICAgICAgXCJtYXRjaGVzXCI6IFtcImh0dHBzOi8vbWVldC5nb29nbGUuY29tLypcIl0sXHJcbiAgICAgIFwianNcIjogW1wic3JjL2NvbnRlbnQvaW5kZXgudHNcIl0sXHJcbiAgICAgIFwidHlwZVwiOiBcIm1vZHVsZVwiXHJcbiAgICB9XHJcbiAgXSxcclxuICBcImFjdGlvblwiOiB7XHJcbiAgICBcImRlZmF1bHRfcG9wdXBcIjogXCJzcmMvdWkvcG9wdXAvaW5kZXguaHRtbFwiLFxyXG4gICAgXCJkZWZhdWx0X3RpdGxlXCI6IFwiTGluZ29IYW5kc1wiXHJcbiAgfSxcclxuICBcIm9wdGlvbnNfcGFnZVwiOiBcInNyYy91aS9vcHRpb25zL2luZGV4Lmh0bWxcIixcclxuICBcIndlYl9hY2Nlc3NpYmxlX3Jlc291cmNlc1wiOiBbXHJcbiAgICB7XHJcbiAgICAgIFwicmVzb3VyY2VzXCI6IFtcclxuICAgICAgICBcImFzc2V0cy8qXCIsXHJcbiAgICAgICAgXCIqLmdsYlwiLFxyXG4gICAgICAgIFwiYW5pbWF0aW9ucy8qXCJcclxuICAgICAgXSxcclxuICAgICAgXCJtYXRjaGVzXCI6IFtcImh0dHBzOi8vbWVldC5nb29nbGUuY29tLypcIl1cclxuICAgIH1cclxuICBdLFxyXG4gIFwiaWNvbnNcIjoge1xyXG4gICAgXCIxNlwiOiBcImljb25zL2ljb24xNi5wbmdcIixcclxuICAgIFwiNDhcIjogXCJpY29ucy9pY29uNDgucG5nXCIsXHJcbiAgICBcIjEyOFwiOiBcImljb25zL2ljb24xMjgucG5nXCJcclxuICB9XHJcbn1cclxuIl0sCiAgIm1hcHBpbmdzIjogIjtBQUE4WixTQUFTLG9CQUFvQjtBQUMzYixTQUFTLFdBQVc7QUFDcEIsT0FBTyxXQUFXOzs7QUNGbEI7QUFBQSxFQUNFLGtCQUFvQjtBQUFBLEVBQ3BCLE1BQVE7QUFBQSxFQUNSLFNBQVc7QUFBQSxFQUNYLGFBQWU7QUFBQSxFQUNmLGFBQWU7QUFBQSxJQUNiO0FBQUEsSUFDQTtBQUFBLElBQ0E7QUFBQSxFQUNGO0FBQUEsRUFDQSxrQkFBb0I7QUFBQSxJQUNsQjtBQUFBLEVBQ0Y7QUFBQSxFQUNBLFlBQWM7QUFBQSxJQUNaLGdCQUFrQjtBQUFBLElBQ2xCLE1BQVE7QUFBQSxFQUNWO0FBQUEsRUFDQSxpQkFBbUI7QUFBQSxJQUNqQjtBQUFBLE1BQ0UsU0FBVyxDQUFDLDJCQUEyQjtBQUFBLE1BQ3ZDLElBQU0sQ0FBQyxzQkFBc0I7QUFBQSxNQUM3QixNQUFRO0FBQUEsSUFDVjtBQUFBLEVBQ0Y7QUFBQSxFQUNBLFFBQVU7QUFBQSxJQUNSLGVBQWlCO0FBQUEsSUFDakIsZUFBaUI7QUFBQSxFQUNuQjtBQUFBLEVBQ0EsY0FBZ0I7QUFBQSxFQUNoQiwwQkFBNEI7QUFBQSxJQUMxQjtBQUFBLE1BQ0UsV0FBYTtBQUFBLFFBQ1g7QUFBQSxRQUNBO0FBQUEsUUFDQTtBQUFBLE1BQ0Y7QUFBQSxNQUNBLFNBQVcsQ0FBQywyQkFBMkI7QUFBQSxJQUN6QztBQUFBLEVBQ0Y7QUFBQSxFQUNBLE9BQVM7QUFBQSxJQUNQLE1BQU07QUFBQSxJQUNOLE1BQU07QUFBQSxJQUNOLE9BQU87QUFBQSxFQUNUO0FBQ0Y7OztBRHZDQSxJQUFPLHNCQUFRLGFBQWE7QUFBQSxFQUMxQixTQUFTLENBQUMsTUFBTSxHQUFHLElBQUksRUFBRSwyQkFBUyxDQUFDLENBQUM7QUFBQSxFQUNwQyxRQUFRO0FBQUEsSUFDTixRQUFRO0FBQUEsRUFDVjtBQUFBLEVBQ0EsY0FBYztBQUFBLElBQ1osU0FBUyxDQUFDLDJCQUEyQixpQkFBaUI7QUFBQSxFQUN4RDtBQUFBLEVBQ0EsT0FBTztBQUFBLElBQ0wsUUFBUTtBQUFBLElBQ1IsZUFBZTtBQUFBLE1BQ2IsT0FBTztBQUFBLFFBQ0wsT0FBTztBQUFBLFFBQ1AsU0FBUztBQUFBLFFBQ1QsV0FBVztBQUFBLFFBQ1gsV0FBVztBQUFBLE1BQ2I7QUFBQSxNQUNBLFFBQVE7QUFBQSxRQUNOLGNBQWM7QUFBQSxVQUNaLGdCQUFnQixDQUFDLE9BQU87QUFBQSxVQUN4QixnQkFBZ0IsQ0FBQyxTQUFTLFdBQVc7QUFBQSxVQUNyQyxvQkFBb0IsQ0FBQyx5QkFBeUI7QUFBQSxRQUNoRDtBQUFBLE1BQ0Y7QUFBQSxJQUNGO0FBQUEsRUFDRjtBQUNGLENBQUM7IiwKICAibmFtZXMiOiBbXQp9Cg==

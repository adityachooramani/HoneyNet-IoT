# IoT Honeypot Dashboard

Professional, real-time monitoring dashboard for IoT honeypot systems built with React, TypeScript, and modern web technologies.

## 🚀 Features

- **Real-time Attack Monitoring** - WebSocket integration for live threat updates
- **Interactive Analytics** - Chart.js visualizations for attack patterns and trends
- **Device Management** - Monitor all honeypot endpoints and their status
- **Live Feed** - Continuous stream of detected threats with filtering
- **Export Capabilities** - CSV export for further analysis
- **Responsive Design** - Beautiful UI that works on all devices
- **Backend Integration** - Ready to connect to your Flask/Python backend

## 🛠️ Tech Stack

- **Framework**: React 18 + TypeScript
- **Build Tool**: Vite
- **Styling**: TailwindCSS with custom blue theme
- **Charts**: Chart.js via react-chartjs-2
- **Real-time**: socket.io-client
- **Animations**: Framer Motion
- **Icons**: Lucide React
- **Fonts**: Inter (headings) & Noto Sans (body)

## 📦 Installation

```bash
# Install dependencies
npm install

# Start development server
npm run dev

# Build for production
npm run build

# Preview production build
npm run preview
```

## ⚙️ Configuration

### Environment Variables

Create a `.env.local` file in the project root:

```env
VITE_API_BASE=http://localhost:5000
VITE_WS_BASE=http://localhost:5000
```

### Backend Requirements

The dashboard expects the following REST API endpoints:

**GET /api/stats**
```json
{
  "success": true,
  "data": {
    "total_attacks": 1234,
    "blocked_attacks": 915,
    "active_devices": 5,
    "unique_ips": 876,
    "threat_level": "Medium"
  }
}
```

**GET /api/attacks?limit=50**
```json
{
  "success": true,
  "data": [
    {
      "id": "uuid",
      "timestamp": "2025-01-15T10:30:00Z",
      "source_ip": "203.0.113.5",
      "country": "India",
      "country_code": "IN",
      "latitude": 12.97,
      "longitude": 77.59,
      "isp": "ISP Name",
      "method": "POST",
      "path": "/honeypot/camera",
      "severity": "High",
      "status": "detected",
      "user_agent": "Mozilla/5.0...",
      "payload": "{...}"
    }
  ]
}
```

**GET /api/devices**
```json
{
  "success": true,
  "data": [
    {
      "id": "device-1",
      "name": "Camera Honeypot",
      "type": "camera",
      "status": "online",
      "ip": "192.168.1.100",
      "attacks": 234,
      "last_seen": "2025-01-15T10:30:00Z"
    }
  ]
}
```

**GET /api/attacks/stats?range=24h**
```json
{
  "success": true,
  "data": {
    "attack_types": {
      "SQL Injection": 45,
      "XSS": 32,
      "Brute Force": 18
    },
    "top_countries": [
      { "country": "China", "count": 123 },
      { "country": "Russia", "count": 89 }
    ],
    "hourly_trend": [
      { "hour": "00:00", "count": 12 },
      { "hour": "01:00", "count": 15 }
    ]
  }
}
```

### WebSocket Events

The dashboard connects to your WebSocket server and listens for:

**Server → Client:**
- `status` - Connection status and server time
- `new_attack` - Real-time attack notification (AttackObject)
- `latest_attacks` - Array of recent attacks

**Client → Server:**
- `request_latest_attacks` - Request recent attacks

### Example Backend Connection

```typescript
// The dashboard automatically connects using:
import { io } from 'socket.io-client';

const socket = io('http://localhost:5000');

socket.on('new_attack', (attack) => {
  console.log('New attack:', attack);
  // UI automatically updates
});

socket.emit('request_latest_attacks');
```

## 🎨 Design System

The dashboard uses a custom blue security theme with semantic tokens:

- **Background**: `#08101A` (very dark navy)
- **Panels**: `#0E2A47` (deep blue)
- **Primary**: `#3FA9F5` (bright sky blue)
- **Muted**: `#9CC8FF` (light steel blue)
- **Danger**: `#FF6B6B` (salmon red)
- **Success**: `#4ADE80` (green)

All colors are defined as HSL CSS variables in `src/index.css` and can be easily customized.

## 📱 Pages

- **Dashboard** - KPIs, attack timeline, recent attacks table
- **Live Feed** - Real-time attack stream with pause/resume
- **Devices** - Honeypot device management
- **Analytics** - Charts and trend analysis
- **Settings** - Backend configuration
- **About** - Project info and setup guide

## 🔧 Development Mode

In development, you can enable mock mode from Settings if no backend is available. This is opt-in and only for testing purposes.

## 🧪 Testing

### Running the Development Server

```bash
# Install dependencies (if not already done)
npm install

# Start the development server
npm run dev
```

The frontend will run on `http://localhost:8080` (or the port Vite assigns).

### Backend Setup

Ensure your backend is running at `http://localhost:5000` (or configure via `VITE_API_BASE` and `VITE_WS_BASE`):

```bash
# In the backend directory
cd ../backend
python server.py
```

### Burst Test Script

Test the real-time attack handling with a burst of simulated attacks:

```bash
# Run burst test (default: 40 attacks)
./tests/simulate_burst.sh http://localhost:5000

# Or specify custom count
./tests/simulate_burst.sh http://localhost:5000 100
```

**Expected Behavior:**
- Chart updates immediately with each attack (fast path)
- Total Attacks KPI increments smoothly in batches (~400ms throttle)
- UI remains responsive during burst
- No console errors
- Attacks array stays bounded at 50 items

### Manual Testing

1. **Test Single Attack:**
   ```bash
   curl -X POST "http://localhost:5000/honeypot/ping?info=test_attack"
   ```
   - Chart should update immediately
   - Total Attacks should increment within 400-600ms
   - New attack should appear in Recent Attacks table with highlight
   - **No console errors** - especially no "Failed to execute 'addColorStop'" errors

2. **Test Socket Connection:**
   - Open browser console
   - Should see "useLiveAttacks: Socket connected" with socket ID
   - Status should show "Connected"
   - If socket fails, should see "useLiveAttacks: Socket connect_error" warnings
   - After 3 failed attempts, polling fallback should activate automatically

3. **Test Reconciliation:**
   - Wait 30 seconds after connecting
   - Check console for "Reconciliation" logs
   - KPI should sync with server stats

4. **Test Color Gradient Fix:**
   - Open browser DevTools
   - In Console, verify no errors like: `SyntaxError: Failed to execute 'addColorStop'`
   - Chart should render with gradient fill (no blank chart)
   - Try modifying CSS variable `--accent` to different formats (hex, rgb, hsl, space-separated)
   - Chart should adapt without crashing

5. **Test Error Boundary:**
   - Chart should render normally
   - If chart fails, ErrorBoundary should show fallback UI instead of crashing entire page
   - Other dashboard components should remain functional

### Performance Validation

- **Chart Updates:** Direct Chart.js manipulation (no React re-renders)
- **KPI Updates:** Batched every 400ms (configurable)
- **State Management:** Attacks limited to 50 items max
- **Memoization:** Attack rows only re-render when their data changes
- **Animations:** Respects `prefers-reduced-motion` setting

### Testing Color Fixes and WebSocket Robustness

**Exact test commands to reproduce fixes:**

```bash
# 1. Start backend (if not running)
cd ../backend
python server.py
# Backend should start on http://localhost:5000

# 2. Start frontend
cd ../IotHoneyNet
npm run dev
# Frontend should start on http://localhost:8080 (or port Vite assigns)

# 3. Open browser to http://localhost:8080
# Open DevTools Console (F12)

# 4. Simulate an attack
curl "http://localhost:5000/honeypot/ping?info=test_attack_from_local"
```

**Expected Console Output:**
- ✅ `useLiveAttacks: Connecting to http://localhost:5000`
- ✅ `useLiveAttacks: Socket connected <socket-id>` (or polling fallback if socket unavailable)
- ✅ `useLiveAttacks: New attack received: <attack-id>`
- ❌ **NO** `SyntaxError: Failed to execute 'addColorStop'`
- ❌ **NO** `Uncaught TypeError` related to colors
- ❌ **NO** `WebSocket closed before the connection is established` (if socket fails, should show graceful fallback)

**Expected Visual Results:**
- Chart renders with gradient fill
- Chart updates immediately when attack arrives
- Total Attacks KPI increments
- Recent Attacks table shows new entry
- No blank/broken chart component
- Dashboard remains functional

**If Socket Cannot Connect:**
- Console should show: `useLiveAttacks: Socket connect_error` (warnings, not errors)
- After 3 failed attempts: `useLiveAttacks: Multiple connection failures, activating polling fallback`
- Network tab should show periodic polling requests to `/api/attacks?limit=1`
- UI should still update when new attacks arrive via polling

### TypeScript Checks

```bash
# Run TypeScript type checking (if available)
npx tsc --noEmit
```

**Expected:** No type errors related to color functions or socket connections.

## 🚀 Deployment

```bash
# Build the project
npm run build

# The dist/ folder contains the production build
# Deploy to any static hosting service (Vercel, Netlify, etc.)
```

## 📄 Project Structure

```
src/
├── components/          # Reusable UI components
│   ├── Layout.tsx
│   ├── Sidebar.tsx
│   ├── Header.tsx
│   ├── KpiCard.tsx
│   ├── AttackTimeline.tsx
│   ├── RecentAttacksTable.tsx
│   ├── DeviceCard.tsx
│   ├── SocketProvider.tsx
│   └── ToastManager.tsx
├── pages/              # Page components
│   ├── Dashboard.tsx
│   ├── LiveFeed.tsx
│   ├── Devices.tsx
│   ├── Analytics.tsx
│   ├── Settings.tsx
│   └── About.tsx
├── hooks/              # Custom React hooks
│   ├── useLiveAttacks.ts
│   └── useApi.ts
├── lib/                # Utilities and API client
│   ├── api.ts
│   ├── config.ts
│   ├── types.ts
│   └── utils.ts
└── index.css          # Design system and global styles
```

## 🤝 Contributing

Contributions are welcome! Please follow TypeScript strict mode and maintain the existing code style.

## 📝 License

MIT License - feel free to use this dashboard for your honeypot projects.

## 🔗 Links

- [Documentation](./docs)
- [Issue Tracker](./issues)
- [Project Homepage](https://lovable.dev)

---

Built with ❤️ using Lovable

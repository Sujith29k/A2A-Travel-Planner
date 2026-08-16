# A2A Travel Planner — Frontend

A conversational, NLP-first React frontend for the A2A Travel Planner. Features natural language search with real-time entity extraction and a premium glass-morphism design.

## Tech Stack

- **Framework**: React 18 + TypeScript 5.5
- **Build**: Vite 5.3
- **Styling**: Tailwind CSS 3.4 with custom design tokens
- **Routing**: React Router 6.26
- **State**: Zustand 4.5 (with localStorage persistence)
- **Notifications**: react-hot-toast 2.4
- **Testing**: Vitest + React Testing Library

## Features

### NLP-First Search

- **Natural language input**: Type queries like "Find me a flight from BLR to SFO next Friday, 2 adults"
- **Real-time entity extraction**: Automatically detects origins, destinations, dates, passengers, cabin class, hotel style, and car type
- **Editable chips**: Click to refine any parsed entity
- **Confidence indicators**: Low-confidence entities shown with dotted underlines

### Visual Design

- **Glass morphism**: Frosted glass cards with backdrop blur
- **Premium typography**: Inter for UI, Newsreader for display
- **Smooth animations**: Hardware-accelerated with reduced motion support
- **Responsive layout**: Mobile-first with desktop itinerary dock

### Trip Building

- **Compare results**: Browse flights, hotels, cars in organized tabs; recommended badge, score, and assessment from each specialist agent
- **Build itinerary**: One flight, one hotel, and one car at a time (adding replaces the same type)
- **Simulated booking**: Demo checkout with no payment or confirmation email

## Getting Started

### Prerequisites

- Node.js 18+ or 20+
- pnpm, npm, or yarn
- Running orchestrator service at `localhost:8000`

### Installation

```bash
cd frontend

# Install dependencies
npm install

# Start development server
npm run dev
```

The app will be available at [http://localhost:3000](http://localhost:3000).

### Available Scripts

| Script                  | Description               |
| ----------------------- | ------------------------- |
| `npm run dev`           | Start dev server with HMR |
| `npm run build`         | Build for production      |
| `npm run preview`       | Preview production build  |
| `npm run lint`          | Run ESLint                |
| `npm run typecheck`     | Run TypeScript check      |
| `npm run test`          | Run Vitest tests          |
| `npm run test:ui`       | Run tests with UI         |
| `npm run test:coverage` | Run tests with coverage   |

## Project Structure

```
frontend/
├── src/
│   ├── assets/            # Static assets (wordmark, icons)
│   ├── components/        # UI components
│   │   ├── ui/           # Primitive components
│   │   ├── AppShell.tsx  # Main layout with nav + dock
│   │   ├── HeroNLPInput.tsx   # Main search input
│   │   ├── ParseChipsBar.tsx  # Entity chips display
│   │   ├── ChipClarifier.tsx  # Entity editor popover
│   │   ├── ResultCard.tsx     # Unified result card
│   │   └── ItineraryTray.tsx  # Right-side dock
│   ├── features/         # Feature modules
│   │   ├── itinerary/    # Cart state (Zustand)
│   │   └── search/       # Search hook
│   ├── lib/              # Utilities
│   │   ├── api/          # A2A JSON-RPC client
│   │   ├── nlp/          # NLP parser
│   │   │   ├── parseQuery.ts      # Entity extraction
│   │   │   ├── parseQuery.test.ts # Parser tests
│   │   │   └── types.ts           # Entity types
│   │   └── utils/        # Helpers (cn.ts, etc.)
│   ├── pages/            # Route components
│   │   ├── SearchPage.tsx
│   │   ├── ResultsPage.tsx
│   │   └── BookingPage.tsx
│   ├── styles/
│   │   └── globals.css   # CSS variables + utilities
│   ├── test/
│   │   └── setup.ts      # Vitest setup
│   ├── App.tsx
│   └── main.tsx
├── tailwind.config.ts
├── tsconfig.json
└── vite.config.ts
```

## NLP Parser

The client-side NLP parser (`src/lib/nlp/parseQuery.ts`) extracts structured entities from natural language:

```typescript
import { parseQuery } from "@/lib/nlp";

const result = parseQuery("BLR to SFO next Friday, 2 adults, business");
// result.entities = [
//   { type: 'origin', value: 'BLR', confidence: 0.95 },
//   { type: 'destination', value: 'SFO', confidence: 0.95 },
//   { type: 'departDate', value: '2024-01-19', confidence: 0.85 },
//   { type: 'passengers', value: '2', confidence: 1.0 },
//   { type: 'cabinClass', value: 'business', confidence: 0.9 }
// ]
```

### Supported Entity Types

- `origin` / `destination`: IATA codes or city names
- `departDate` / `returnDate`: Relative dates ("next Friday", "in 2 weeks")
- `passengers`: Number of travelers
- `cabinClass`: economy, premium, business, first
- `hotelStyle`: budget, mid-range, luxury, boutique
- `carType`: compact, sedan, suv, luxury, minivan

## Design System

### Colors

| Token     | Hex       | Usage                |
| --------- | --------- | -------------------- |
| `ink`     | `#0B0D0E` | Primary text         |
| `paper`   | `#F7F8F8` | Background           |
| `primary` | `#5B8CFF` | Actions, focus rings |
| `teal`    | `#14B8A6` | Success, completed   |
| `warn`    | `#F59E0B` | Warnings, cars       |
| `error`   | `#EF4444` | Errors, failures     |

### Typography

- **Sans**: Inter (UI text)
- **Serif**: Newsreader (headings)

### Animation

All animations respect `prefers-reduced-motion`:

- `fadeUp`: Entry animation (opacity + translateY)
- `pop`: Scale bounce for confirmations
- `shimmer`: Loading skeleton animation

## Accessibility

- **Skip link**: Jump to main content
- **Focus management**: Visible focus rings
- **ARIA live regions**: Screen reader announcements
- **Keyboard navigation**: Full tab support
- **Reduced motion**: Honors system preferences
- **Semantic HTML**: Proper heading hierarchy

## API Integration

The React app sends a **JSON SearchParams envelope** as A2A message text (not natural-language `buildSearchQuery`). Dates are omitted when unknown:

```json
{
  "origin": "BLR",
  "destination": "SFO",
  "departureDate": "2026-08-21",
  "returnDate": "2026-09-04",
  "passengers": 1,
  "cabinClass": "economy",
  "hotelStyle": "mid-range",
  "carType": "compact",
  "rawQuery": "BLR to SFO next Friday..."
}
```

The orchestrator responds with a JSON envelope keyed by category:

```json
{
  "flights": { "status": "success", "results": [] },
  "hotels": { "status": "success", "results": [] },
  "cars": { "status": "success", "results": [] }
}
```

`parseOrchestratorResponse` uses `JSON.parse` on that envelope and maps service fields (including `score`, `recommended`, `assessment`). Hotel `totalPrice` and car `totalPrice` use trip length: `returnDate − departureDate` (minimum 1 night/day). Leftover markdown from older sessions is scraped as a fallback so the UI does not crash.

Search requires origin and destination only; a date is optional. Results live at `/results?origin=BLR&destination=SFO&...` with the full payload in `sessionStorage`.

External A2A clients may still send natural language; that path is handled by the orchestrator, not this UI.

## Testing

Run the test suite:

```bash
# Run all tests
npm run test

# Run with UI
npm run test:ui

# Run with coverage
npm run test:coverage
```

## License

Part of the A2A Travel Planner project.

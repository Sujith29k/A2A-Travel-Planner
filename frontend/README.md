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

- **Compare results**: Browse flights, hotels, cars in organized tabs
- **Build itinerary**: Add/remove items with instant price totals
- **Service-by-service booking**: Visual progress for each service during checkout
- **Retry on failure**: Easy recovery if a booking step fails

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

The frontend sends natural language to the orchestrator via A2A JSON-RPC:

```typescript
POST /api
{
  "jsonrpc": "2.0",
  "method": "message/send",
  "params": {
    "message": {
      "role": "user",
      "parts": [{ "kind": "text", "text": "BLR to SFO next Friday, 2 adults" }]
    }
  }
}
```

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

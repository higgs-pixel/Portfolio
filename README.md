# Victor Edwin portfolio

React + Vite front end, Express back end.

    npm install
    npm run dev      # http://localhost:5173 with live reload (API on 3001)

    npm run build
    npm start        # production site and API on http://localhost:3001

- Text: `src/content.js`
- Resume: replace `public/Victor-Edwin-Resume.pdf` and `public/resume-preview.jpg`
- Particle shapes: `src/scene/shapes.js`
- Contact form: emails you through Mailgun. Fill in `.env` (see `.env.example`) and restart. Every message is also saved to `server/data/messages.jsonl`.

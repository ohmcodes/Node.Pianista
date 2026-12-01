// Tiny entry point. Everything real lives in /routes, /functions, /libs.
import 'dotenv/config';
import { createApp } from './libs/app.js';

const port = Number(process.env.PORT) || 3019;
createApp().listen(port, () => console.log(`Node.Pianista on http://localhost:${port}`));

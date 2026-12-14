import { Router } from 'express';
import auth from './auth.js';
import voices from './voices.js';
import projects from './projects.js';
import misc from './misc.js';

const r = Router();
r.use(misc);
r.use(auth);
r.use(voices);
r.use(projects);
export default r;

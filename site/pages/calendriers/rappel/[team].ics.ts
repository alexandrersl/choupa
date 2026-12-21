import type { APIRoute } from 'astro';
import { teamCalendarFile, teamIds } from '../../../lib/calendar-file.ts';

export const getStaticPaths = () => teamIds().map((team) => ({ params: { team } }));

export const GET: APIRoute = ({ params }) => teamCalendarFile(params.team!, true);

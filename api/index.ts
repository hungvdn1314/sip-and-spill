import { createApp } from '../server/app';
import { RoomStore } from '../server/roomStore';

const roomStore = new RoomStore({ isServerless: true });
const app = createApp(roomStore);

export default app;

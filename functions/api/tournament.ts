import {db,reply,fail,type Context} from '../_shared/backend.js'
import {publicDraw,type Draw} from '../../shared/tournament.js'
export async function onRequestGet({env}:Context){
 try{const rows=await db<Draw[]>(env,'tournament_state?select=slug,revision,state&order=slug');return reply({draws:rows.map(publicDraw)})}catch(e){return fail(e)}
}

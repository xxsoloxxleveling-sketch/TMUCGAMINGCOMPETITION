import {db,reply,fail,type Context} from '../_shared/backend.js'
import {publicDraw,formats,type Draw} from '../../shared/tournament.js'
export async function onRequestGet({env}:Context){
 try{
  const [rows,games,entries]=await Promise.all([db<Draw[]>(env,'tournament_state?select=slug,revision,state&order=slug'),db<{id:string;slug:string}[]>(env,'games?select=id,slug'),db<{game_id:string}[]>(env,'registrations?select=game_id&status=eq.confirmed&payment_status=eq.verified&delete_after=gt.'+encodeURIComponent(new Date().toISOString())+'&limit=1000')])
  const counts=Object.fromEntries(formats.map(g=>[g.slug,entries.filter(r=>r.game_id===games.find(x=>x.slug===g.slug)?.id).length]))
  return reply({draws:rows.map(publicDraw),counts})
 }catch(e){return fail(e)}
}

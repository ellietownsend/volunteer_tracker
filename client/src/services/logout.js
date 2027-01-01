import supabase from "../../supabase-client";
import { useAuth } from "../context/AuthContext";

export async function removeRefreshToken(uuid){
    console.log("getting here!");
    const {error} = await supabase
    .from('tokens')
    .delete()
    .eq('uid', uuid)

    if(error){
        return {success: false, error: error.message};
    }
    return {success:true, error: null}
}

export function logout(){
    const {session} = useAuth();
    const {success, error} = async () => await removeRefreshToken(session?.user?.id);
    console.log(success, error);
}


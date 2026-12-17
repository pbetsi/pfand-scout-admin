import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://ihvpoyjufzuaypfsppmp.supabase.co';
const supabaseKey = 'sb_publishable_6REUOtUWvO3JmOvxOoJxKQ_KXHfE40d';

export const supabase = createClient(supabaseUrl, supabaseKey);
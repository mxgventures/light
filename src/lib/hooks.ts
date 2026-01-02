import { useEffect, useState } from 'react';
import { supabase } from './supabase';
import { Light } from './api';

// Hook to subscribe to received lights in real-time
export function useReceivedLightSubscription(userId: string | undefined) {
  const [receivedLight, setReceivedLight] = useState<Light | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!userId) {
      setLoading(false);
      return;
    }

    // Initial fetch
    const fetchLight = async () => {
      try {
        const { data, error } = await supabase
          .from('lights')
          .select(
            `
            *,
            from_user:users!lights_from_user_id_fkey(id, username, invite_code)
          `
          )
          .eq('to_user_id', userId)
          .eq('acknowledged', false)
          .gt('expires_at', new Date().toISOString())
          .maybeSingle();

        if (error && error.code !== 'PGRST116') throw error;
        setReceivedLight(data as Light | null);
      } catch (err) {
        console.error('Error fetching received light:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchLight();

    // Subscribe to real-time updates
    const channel = supabase
      .channel('received-lights')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'lights',
          filter: `to_user_id=eq.${userId}`,
        },
        (payload) => {
          if (payload.eventType === 'INSERT' || payload.eventType === 'UPDATE') {
            fetchLight(); // Refetch to get user data
          } else if (payload.eventType === 'DELETE') {
            setReceivedLight(null);
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [userId]);

  return { receivedLight, loading };
}

// Hook to subscribe to sent light status
export function useSentLightSubscription(userId: string | undefined) {
  const [sentLight, setSentLight] = useState<Light | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!userId) {
      setLoading(false);
      return;
    }

    // Initial fetch
    const fetchLight = async () => {
      try {
        const { data, error } = await supabase
          .from('lights')
          .select(
            `
            *,
            to_user:users!lights_to_user_id_fkey(id, username, invite_code)
          `
          )
          .eq('from_user_id', userId)
          .eq('acknowledged', false)
          .maybeSingle();

        if (error && error.code !== 'PGRST116') throw error;
        setSentLight(data as Light | null);
      } catch (err) {
        console.error('Error fetching sent light:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchLight();

    // Subscribe to real-time updates
    const channel = supabase
      .channel('sent-lights')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'lights',
          filter: `from_user_id=eq.${userId}`,
        },
        (payload) => {
          if (payload.eventType === 'INSERT' || payload.eventType === 'UPDATE') {
            fetchLight(); // Refetch to get user data
          } else if (payload.eventType === 'DELETE') {
            setSentLight(null);
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [userId]);

  return { sentLight, loading };
}

// Hook to subscribe to friend requests
export function useFriendRequestsSubscription(userId: string | undefined) {
  const [requests, setRequests] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!userId) {
      setLoading(false);
      return;
    }

    // Initial fetch
    const fetchRequests = async () => {
      try {
        const { data, error } = await supabase
          .from('friendships')
          .select(
            `
            id,
            user_id,
            friend_id,
            status,
            friend:users!friendships_user_id_fkey(id, username, invite_code, created_at)
          `
          )
          .eq('friend_id', userId)
          .eq('status', 'pending');

        if (error) throw error;
        setRequests(data || []);
      } catch (err) {
        console.error('Error fetching friend requests:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchRequests();

    // Subscribe to real-time updates
    const channel = supabase
      .channel('friend-requests')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'friendships',
          filter: `friend_id=eq.${userId}`,
        },
        () => {
          fetchRequests();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [userId]);

  return { requests, loading };
}

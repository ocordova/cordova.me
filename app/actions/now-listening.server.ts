import { cached, TTL } from "~/lib/cache.server";

const LISTENBRAINZ_API = "https://api.listenbrainz.org/1";
const LISTENBRAINZ_USERNAME = "ocordova";
const LISTENBRAINZ_USER_API = `${LISTENBRAINZ_API}/user/${LISTENBRAINZ_USERNAME}`;
const LISTENBRAINZ_PROFILE = `https://listenbrainz.org/user/${LISTENBRAINZ_USERNAME}/`;

export interface NowListening {
  artist: string;
  title: string;
  date?: Date;
  cover: string;
  url: string;
  isPlaying?: boolean;
  album: string;
}

interface ListenBrainzListen {
  listened_at?: number;
  track_metadata: {
    artist_name: string;
    track_name: string;
    release_name?: string;
    additional_info?: { origin_url?: string };
    mbid_mapping?: {
      recording_mbid?: string;
      caa_release_mbid?: string;
    };
  };
}

interface ListenBrainzResponse {
  payload?: { listens?: ListenBrainzListen[] };
}

// Some scrobblers only report the player's home page (e.g. Web Scrobbler on
// YouTube Music sends "https://music.youtube.com/"), which says nothing about
// the track. Only keep origin links that point somewhere specific.
function trackLink(originUrl?: string): string | undefined {
  if (!originUrl || !URL.canParse(originUrl)) return undefined;
  const { pathname, search } = new URL(originUrl);
  return pathname === "/" && !search ? undefined : originUrl;
}

export function toNowListening(
  listen: ListenBrainzListen,
  isPlaying: boolean
): NowListening {
  const meta = listen.track_metadata;
  const mapping = meta.mbid_mapping;

  return {
    artist: meta.artist_name,
    title: meta.track_name,
    date: listen.listened_at ? new Date(listen.listened_at * 1000) : undefined,
    cover: mapping?.caa_release_mbid
      ? `https://coverartarchive.org/release/${mapping.caa_release_mbid}/front-250`
      : "",
    url: mapping?.recording_mbid
      ? `https://musicbrainz.org/recording/${mapping.recording_mbid}`
      : trackLink(meta.additional_info?.origin_url) ?? LISTENBRAINZ_PROFILE,
    isPlaying: isPlaying || undefined,
    album: meta.release_name ?? "",
  };
}

const fetchListens = async (path: string): Promise<ListenBrainzListen[]> => {
  const response = await fetch(`${LISTENBRAINZ_USER_API}/${path}`);
  if (!response.ok) {
    throw new Error(
      `ListenBrainz ${path} responded ${response.status}: ${await response.text()}`
    );
  }
  const data = (await response.json()) as ListenBrainzResponse;
  return data.payload?.listens ?? [];
};

const fetchNowListening = async (): Promise<NowListening> => {
  try {
    // "Playing now" is best-effort: if it fails, fall back to the last listen.
    const [playing, recent] = await Promise.all([
      fetchListens("playing-now").catch((error) => {
        console.error(error);
        return [];
      }),
      fetchListens("listens?count=1"),
    ]);

    if (playing[0]) return toNowListening(playing[0], true);
    if (recent[0]) return toNowListening(recent[0], false);
    throw new Error("ListenBrainz returned no listens");
  } catch (error) {
    console.error(error);
    throw new Error("Failed to fetch now listening data");
  }
};

export const getNowListening = (opts?: { wait?: boolean }) =>
  cached("now-listening", TTL.listening, fetchNowListening, opts);

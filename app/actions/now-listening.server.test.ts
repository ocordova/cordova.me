import { describe, expect, it } from "vitest";
import { toNowListening } from "./now-listening.server";

describe("toNowListening", () => {
  it("maps a mapped ListenBrainz listen", () => {
    const result = toNowListening(
      {
        listened_at: 1557927463,
        track_metadata: {
          artist_name: "Gene Chandler",
          track_name: "Nothing Can Stop Me",
          release_name: "Rock The Boat",
          mbid_mapping: {
            recording_mbid: "79064512-0c42-4ff2-a8fe-5b4b87657c33",
            caa_release_mbid: "aade5435-234a-4e58-b455-127770b0ff9d",
          },
        },
      },
      false
    );

    expect(result).toEqual({
      artist: "Gene Chandler",
      title: "Nothing Can Stop Me",
      date: new Date(1557927463 * 1000),
      cover:
        "https://coverartarchive.org/release/aade5435-234a-4e58-b455-127770b0ff9d/front-250",
      url: "https://musicbrainz.org/recording/79064512-0c42-4ff2-a8fe-5b4b87657c33",
      isPlaying: undefined,
      album: "Rock The Boat",
    });
  });

  it("maps an unmapped playing-now listen", () => {
    const result = toNowListening(
      {
        track_metadata: {
          artist_name: "Yuridia",
          track_name: "Así Fue",
          additional_info: { origin_url: "https://example.com/watch" },
        },
      },
      true
    );

    expect(result).toEqual({
      artist: "Yuridia",
      title: "Así Fue",
      date: undefined,
      cover: "",
      url: "https://example.com/watch",
      isPlaying: true,
      album: "",
    });
  });

  it("ignores an origin link that is only a site's home page", () => {
    const result = toNowListening(
      {
        track_metadata: {
          artist_name: "Red Hot Chili Peppers",
          track_name: "Californication",
          additional_info: { origin_url: "https://music.youtube.com/" },
        },
      },
      true
    );

    expect(result.url).toBe("https://listenbrainz.org/user/ocordova/");
  });

  it("falls back to the ListenBrainz profile when there is no link", () => {
    const result = toNowListening(
      { track_metadata: { artist_name: "A", track_name: "B" } },
      false
    );

    expect(result.url).toBe("https://listenbrainz.org/user/ocordova/");
  });
});

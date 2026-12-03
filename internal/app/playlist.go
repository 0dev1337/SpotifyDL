package app

import (
	"fmt"
	"html"
	"regexp"
	"strings"

	"github.com/0dev1337/SpotifyDL/pkg/spotify"
)

// Playlist is the playlist as shown in the UI.
type Playlist struct {
	ID              string  `json:"id"`
	Name            string  `json:"name"`
	Description     string  `json:"description"`
	Owner           string  `json:"owner"`
	Followers       int     `json:"followers"`
	CoverURL        string  `json:"coverUrl"`
	Color           string  `json:"color"`
	TotalDurationMs int     `json:"totalDurationMs"`
	Tracks          []Track `json:"tracks"`
}

type Track struct {
	Index      int    `json:"index"`
	Name       string `json:"name"`
	Artists    string `json:"artists"`
	Album      string `json:"album"`
	CoverURL   string `json:"coverUrl"`
	DurationMs int    `json:"durationMs"`
	Explicit   bool   `json:"explicit"`
}

func toPlaylist(id string, resp *spotify.PlaylistResponse, tracks []spotify.TrackData) Playlist {
	p := resp.Data.PlaylistV2
	out := Playlist{
		ID:          id,
		Name:        p.Name,
		Description: plainText(p.Description),
		Owner:       p.OwnerV2.Data.Name,
		Followers:   p.Followers,
		Color:       headerColor(p.VisualIdentity),
		Tracks:      make([]Track, len(tracks)),
	}
	if len(p.Images.Items) > 0 {
		out.CoverURL = largestImage(p.Images.Items[0].Sources)
	}

	for i, t := range tracks {
		out.Tracks[i] = Track{
			Index:      i,
			Name:       t.Name,
			Artists:    strings.Join(t.ArtistNames(), ", "),
			Album:      t.AlbumOfTrack.Name,
			CoverURL:   smallestImage(t.AlbumOfTrack.CoverArt.Sources, 64),
			DurationMs: t.TrackDuration.TotalMilliseconds,
			Explicit:   t.ContentRating.Label == "EXPLICIT",
		}
		out.TotalDurationMs += t.TrackDuration.TotalMilliseconds
	}
	if out.CoverURL == "" && len(tracks) > 0 {
		out.CoverURL = largestImage(tracks[0].AlbumOfTrack.CoverArt.Sources)
	}
	return out
}

func headerColor(v spotify.VisualIdentity) string {
	c := v.SquareCoverImage.ExtractedColorSet.HighContrast.BackgroundBase
	if c.Alpha == 0 {
		return ""
	}
	return fmt.Sprintf("#%02x%02x%02x", c.Red, c.Green, c.Blue)
}

var tagPattern = regexp.MustCompile(`<[^>]*>`)

// plainText strips the HTML links Spotify puts in playlist descriptions.
func plainText(s string) string {
	return strings.TrimSpace(html.UnescapeString(tagPattern.ReplaceAllString(s, "")))
}

// smallestImage picks the smallest image at least minSize wide, falling back
// to the largest available.
func smallestImage(sources []spotify.ImageSource, minSize int) string {
	best, bestW := "", 0
	for _, s := range sources {
		if s.Width >= minSize && (best == "" || s.Width < bestW) {
			best, bestW = s.URL, s.Width
		}
	}
	if best != "" {
		return best
	}
	return largestImage(sources)
}

func largestImage(sources []spotify.ImageSource) string {
	url, w := "", -1
	for _, s := range sources {
		if s.Width > w {
			url, w = s.URL, s.Width
		}
	}
	return url
}

// ParsePlaylistID extracts a playlist ID from a URL, URI or bare ID.
func ParsePlaylistID(input string) string {
	input = strings.TrimSpace(input)
	if input == "" {
		return ""
	}

	if strings.HasPrefix(input, "spotify:playlist:") {
		return strings.TrimPrefix(input, "spotify:playlist:")
	}

	if idx := strings.Index(input, "playlist/"); idx >= 0 {
		id := input[idx+len("playlist/"):]
		if end := strings.IndexAny(id, "?#/"); end >= 0 {
			id = id[:end]
		}
		return id
	}

	if strings.ContainsAny(input, " /:") {
		return ""
	}
	return input
}

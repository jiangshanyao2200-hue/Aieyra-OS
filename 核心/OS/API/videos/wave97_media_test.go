package videos

import (
	"bytes"
	"encoding/binary"
	"math"
	"testing"
)

func TestWave97InspectMP4RejectsNonMP4BrandDuplicateMoovExtremeDurationAndAudioTrack(t *testing.T) {
	movie := make([]byte, 20)
	binary.BigEndian.PutUint32(movie[12:16], 1000)
	binary.BigEndian.PutUint32(movie[16:20], 5000)
	track := make([]byte, 84)
	binary.BigEndian.PutUint32(track[76:80], 640<<16)
	binary.BigEndian.PutUint32(track[80:84], 360<<16)
	samples := make([]byte, 8)
	binary.BigEndian.PutUint32(samples[4:], 1)
	makeHdlr := func(kind string) []byte {
		b := make([]byte, 12)
		copy(b[8:12], kind)
		return mediaBox("hdlr", b)
	}
	makeMP4 := func(brand string, mvhd []byte, hdlr string, extraMoov bool) []byte {
		mdiaParts := [][]byte{}
		if hdlr != "" {
			mdiaParts = append(mdiaParts, makeHdlr(hdlr))
		}
		mdiaParts = append(mdiaParts, mediaBox("minf", mediaBox("stbl", mediaBox("stsd", samples, mediaBox("avc1")))))
		moov := mediaBox("moov", mediaBox("mvhd", mvhd), mediaBox("trak", mediaBox("tkhd", track), mediaBox("mdia", mdiaParts...)))
		parts := [][]byte{
			mediaBox("ftyp", []byte(brand+"\x00\x00\x00\x00")),
			mediaBox("mdat", []byte("payload")),
			moov,
		}
		if extraMoov {
			parts = append(parts, moov)
		}
		return bytes.Join(parts, nil)
	}

	// 1) Non-MP4 brand (avif) rejected
	avif := makeMP4("avif", movie, "vide", false)
	if _, err := InspectMP4(bytes.NewReader(avif), int64(len(avif))); err == nil {
		t.Fatal("expected avif ftyp brand to be rejected")
	}

	// 2) Duplicate moov rejected
	dupMoov := makeMP4("mp42", movie, "vide", true)
	if _, err := InspectMP4(bytes.NewReader(dupMoov), int64(len(dupMoov))); err == nil {
		t.Fatal("expected duplicate moov box to be rejected")
	}

	// 3) Extreme v1 duration (MaxUint64-1 / 1) rejected
	extreme := make([]byte, 32)
	extreme[0] = 1
	binary.BigEndian.PutUint32(extreme[20:24], 1)
	binary.BigEndian.PutUint64(extreme[24:32], math.MaxUint64-1)
	badDur := makeMP4("isom", extreme, "vide", false)
	if _, err := InspectMP4(bytes.NewReader(badDur), int64(len(badDur))); err == nil {
		t.Fatal("expected extreme duration to be rejected")
	}

	// 4) Non-video hdlr ("soun") track rejected
	audioOnly := makeMP4("isom", movie, "soun", false)
	if _, err := InspectMP4(bytes.NewReader(audioOnly), int64(len(audioOnly))); err == nil {
		t.Fatal("expected audio hdlr track to be rejected as video")
	}

	// 5) Valid MP4 with vide hdlr passes
	okMP4 := makeMP4("mp42", movie, "vide", false)
	m, err := InspectMP4(bytes.NewReader(okMP4), int64(len(okMP4)))
	if err != nil || m.Width != 640 || m.Height != 360 || m.Codec != "avc1" {
		t.Fatalf("valid MP4 with vide hdlr failed: %+v err=%v", m, err)
	}
}

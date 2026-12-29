package protocol

import "testing"

func TestStage119ImageRequestValidateHardening(t *testing.T) {
	valid := ImageRequest{Prompt: "A calm forest", Model: "gpt-image-1", Size: "1024x1024", Quality: "hd", Operation: "generate"}
	if err := valid.Validate(); err != nil {
		t.Fatalf("valid ImageRequest rejected: %v", err)
	}

	cases := []struct {
		name string
		req  ImageRequest
	}{
		{"invalid_utf8_prompt", ImageRequest{Prompt: "bad\xffutf8", Model: "gpt-image-1", Size: "auto"}},
		{"invalid_utf8_model", ImageRequest{Prompt: "ok", Model: "m\xff", Size: "auto"}},
		{"whitespace_model", ImageRequest{Prompt: "ok", Model: "   ", Size: "auto"}},
		{"unknown_operation", ImageRequest{Prompt: "ok", Model: "m", Size: "auto", Operation: "delete"}},
		{"ctrl_in_quality", ImageRequest{Prompt: "ok", Model: "m", Size: "auto", Quality: "high\r\n"}},
		{"ctrl_in_protocol_model", ImageRequest{Prompt: "ok", Model: "m", Size: "auto", ProtocolModel: "pm\x00"}},
		{"too_many_images", ImageRequest{Prompt: "ok", Model: "m", Size: "auto", Operation: "edit", Images: make([]ImageEditInput, 33)}},
		{"oversized_edit_images", ImageRequest{Prompt: "ok", Model: "m", Size: "auto", Operation: "edit", Images: []ImageEditInput{{Data: make([]byte, ImageEditByteLimit+1)}}}},
	}
	for _, tc := range cases {
		if err := tc.req.Validate(); err == nil {
			t.Errorf("case %s unexpectedly accepted", tc.name)
		}
	}
}

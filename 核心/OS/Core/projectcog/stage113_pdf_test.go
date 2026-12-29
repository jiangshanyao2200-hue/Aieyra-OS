package projectcog

import (
	"bytes"
	"context"
	"errors"
	"fmt"
	"testing"
)

func buildPDFWithObjects(objects []string) []byte {
	var buf bytes.Buffer
	buf.WriteString("%PDF-1.4\n")
	offsets := make([]int, len(objects)+1)
	for i, body := range objects {
		offsets[i+1] = buf.Len()
		fmt.Fprintf(&buf, "%d 0 obj\n%s\nendobj\n", i+1, body)
	}
	xref := buf.Len()
	fmt.Fprintf(&buf, "xref\n0 %d\n0000000000 65535 f \n", len(objects)+1)
	for i := 1; i <= len(objects); i++ {
		fmt.Fprintf(&buf, "%010d 00000 n \n", offsets[i])
	}
	fmt.Fprintf(&buf, "trailer\n<< /Size %d /Root 1 0 R >>\nstartxref\n%d\n%%%%EOF\n", len(objects)+1, xref)
	return buf.Bytes()
}

func TestExtractPDFCyclicContentsArrayReturnsErrDocumentWithoutStackOverflow(t *testing.T) {
	// Object 4 is a self-referential indirect array [4 0 R]. Without a depth/node
	// guard in checkPDFStreamValue, this triggers an unrecoverable Go stack overflow.
	pdfBytes := buildPDFWithObjects([]string{
		"<< /Type /Catalog /Pages 2 0 R >>",
		"<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
		"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R >>",
		"[4 0 R]",
	})
	_, err := Extract(context.Background(), "cyclic.pdf", pdfBytes)
	if !errors.Is(err, ErrDocument) {
		t.Fatalf("expected ErrDocument for cyclic PDF Contents array, got %v", err)
	}
}

func TestExtractPDFExponentialArrayDAGBounded(t *testing.T) {
	// Build a 14-level binary DAG (2^14 = 16384 leaves) within maxPDFStreamDepth
	// to confirm maxPDFStreamNodes stops combinatorial traversal cleanly.
	objs := []string{
		"<< /Type /Catalog /Pages 2 0 R >>",
		"<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
		"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R >>",
	}
	const levels = 14
	for i := 0; i < levels; i++ {
		nextObj := 4 + i + 1
		objs = append(objs, fmt.Sprintf("[%d 0 R %d 0 R]", nextObj, nextObj))
	}
	objs = append(objs, "[]")
	pdfBytes := buildPDFWithObjects(objs)
	_, err := Extract(context.Background(), "dag.pdf", pdfBytes)
	if !errors.Is(err, ErrDocument) {
		t.Fatalf("expected ErrDocument for exponential PDF Contents DAG, got %v", err)
	}
}

package main

import (
	"bytes"
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync"
	"time"
)

type flushRecorder struct{ *httptest.ResponseRecorder }

func (f *flushRecorder) Flush() {}

type safeRecorder struct {
	*httptest.ResponseRecorder
	mu     sync.Mutex
	stream bytes.Buffer
}

func (f *safeRecorder) Write(p []byte) (int, error) { f.mu.Lock(); defer f.mu.Unlock(); return f.stream.Write(p) }
func (f *safeRecorder) Stream() string              { f.mu.Lock(); defer f.mu.Unlock(); return f.stream.String() }
func (f *safeRecorder) Flush()                      {}

func handler(w http.ResponseWriter, r *http.Request) {
	for i := 0; i < 2000; i++ {
		fmt.Fprintf(w, "data: chunk-%d replay-me\n\n", i)
		w.(http.Flusher).Flush()
		time.Sleep(10 * time.Microsecond)
	}
}

func main() {
	for name, rec := range map[string]interface {
		http.ResponseWriter
		http.Flusher
	}{"ResponseRecorder.Body.String (old)": &flushRecorder{httptest.NewRecorder()}, "mutexed Stream (new)": &safeRecorder{ResponseRecorder: httptest.NewRecorder()}} {
		done := make(chan struct{})
		go func() { handler(rec, httptest.NewRequest("GET", "/", nil)); close(done) }()
		deadline := time.Now().Add(300 * time.Millisecond)
		hits, reads := 0, 0
		for time.Now().Before(deadline) {
			var body string
			if r, ok := rec.(*flushRecorder); ok { body = r.Body.String() } else { body = rec.(*safeRecorder).Stream() }
			reads++
			if strings.Contains(body, "replay-me") { hits++ }
			if strings.Contains(body, "short-write") { hits++ }
		}
		<-done
		fmt.Printf("%s: %d concurrent reads, %d hits\n", name, reads, hits)
	}
}

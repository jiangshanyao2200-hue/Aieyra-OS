package main

import (
	"fmt"
	"os"

	"golang.org/x/sys/windows"
)

func main() {
	if err := run(os.Args[1:]); err != nil {
		if len(os.Args) > 1 {
			fmt.Fprintln(os.Stderr, err)
		} else {
			message, _ := windows.UTF16PtrFromString(err.Error())
			title, _ := windows.UTF16PtrFromString("Aieyra Link")
			windows.MessageBox(0, message, title, windows.MB_ICONERROR)
		}
		os.Exit(1)
	}
}

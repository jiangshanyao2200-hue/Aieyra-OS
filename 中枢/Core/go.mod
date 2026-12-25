module github.com/aieyra/aieyra-os/CORE/assembly

go 1.26.8

require (
	github.com/aieyra/aieyra-os/CORE v0.0.0
	github.com/aieyra/aieyra-os/contracts v0.0.0
	github.com/aieyra/aieyra-os/program v0.0.0
	golang.org/x/sys v0.49.0
)

require (
	github.com/aieyra/aieyra-os/agent v0.0.0 // indirect
	github.com/aieyra/aieyra-os/api v0.0.0 // indirect
	github.com/aieyra/aieyra-os/halo v0.0.0 // indirect
	github.com/aieyra/aieyra-os/internal-link v0.0.0 // indirect
	github.com/aieyra/aieyra-os/theme v0.0.0 // indirect
	github.com/aieyra/aieyra-os/tool v0.0.0 // indirect
	github.com/charmbracelet/x/ansi v0.11.8 // indirect
	github.com/clipperhouse/displaywidth v0.11.0 // indirect
	github.com/clipperhouse/uax29/v2 v2.7.0 // indirect
	github.com/dustin/go-humanize v1.0.1 // indirect
	github.com/ledongthuc/pdf v0.0.0-20261209143936-5d80f2d4399e // indirect
	github.com/lucasb-eyer/go-colorful v1.4.1 // indirect
	github.com/mattn/go-isatty v0.0.20 // indirect
	github.com/mattn/go-runewidth v0.0.30 // indirect
	github.com/ncruces/go-strftime v1.0.0 // indirect
	github.com/remyoudompheng/bigfft v0.0.0-20230129092748-24d4a6f8daec // indirect
	golang.org/x/exp v0.0.0-20251023183803-a4bb9ffd2546 // indirect
	golang.org/x/image v0.47.0 // indirect
	golang.org/x/text v0.43.0 // indirect
	modernc.org/libc v1.67.6 // indirect
	modernc.org/mathutil v1.7.1 // indirect
	modernc.org/memory v1.11.0 // indirect
	modernc.org/sqlite v1.44.3 // indirect
)

replace github.com/aieyra/aieyra-os/CORE => ../../核心/OS/Core

replace github.com/aieyra/aieyra-os/agent => ../../核心/OS/Agent

replace github.com/aieyra/aieyra-os/api => ../../核心/OS/API

replace github.com/aieyra/aieyra-os/contracts => ../../核心/OS/Contracts

replace github.com/aieyra/aieyra-os/halo => ../../核心/OS/Halo

replace github.com/aieyra/aieyra-os/internal-link => ../../核心/OS/InternalLink

replace github.com/aieyra/aieyra-os/program => ../../核心/OS/Program

replace github.com/aieyra/aieyra-os/theme => ../../核心/OS/Theme

replace github.com/aieyra/aieyra-os/tool => ../../核心/OS/Tool

package main

import (
	"bytes"
	"encoding/binary"
	"flag"
	"fmt"
	"image"
	"image/color"
	_ "image/png"
	"os"
	"path/filepath"
)

func main() {
	input := flag.String("in", "", "source PNG icon")
	output := flag.String("out", "", "destination ICO file")
	flag.Parse()
	if *input == "" || *output == "" {
		fmt.Fprintln(os.Stderr, "usage: icon -in source.png -out icon.ico")
		os.Exit(2)
	}
	if err := writeICO(*input, *output); err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
}

func writeICO(input, output string) error {
	file, err := os.Open(input)
	if err != nil {
		return fmt.Errorf("open source icon: %w", err)
	}
	defer file.Close()

	source, _, err := image.Decode(file)
	if err != nil {
		return fmt.Errorf("decode source icon: %w", err)
	}
	bounds := source.Bounds()
	if bounds.Dx() != bounds.Dy() {
		return fmt.Errorf("source icon must be square, got %dx%d", bounds.Dx(), bounds.Dy())
	}

	sizes := []int{16, 24, 32, 48, 64, 128, 256}
	images := make([][]byte, 0, len(sizes))
	for _, size := range sizes {
		images = append(images, encodeDIB(resize(source, size)))
	}

	if err := os.MkdirAll(filepath.Dir(output), 0o755); err != nil {
		return fmt.Errorf("create icon directory: %w", err)
	}
	out, err := os.Create(output)
	if err != nil {
		return fmt.Errorf("create ICO: %w", err)
	}
	defer out.Close()

	if err := binary.Write(out, binary.LittleEndian, uint16(0)); err != nil {
		return err
	}
	if err := binary.Write(out, binary.LittleEndian, uint16(1)); err != nil {
		return err
	}
	if err := binary.Write(out, binary.LittleEndian, uint16(len(sizes))); err != nil {
		return err
	}

	offset := uint32(6 + 16*len(sizes))
	for i, size := range sizes {
		dim := byte(size)
		if size == 256 {
			dim = 0
		}
		entry := struct {
			Width, Height, ColorCount, Reserved byte
			Planes, BitCount                    uint16
			BytesInResource, ImageOffset        uint32
		}{
			Width: dim, Height: dim, Planes: 1, BitCount: 32,
			BytesInResource: uint32(len(images[i])), ImageOffset: offset,
		}
		if err := binary.Write(out, binary.LittleEndian, entry); err != nil {
			return err
		}
		offset += uint32(len(images[i]))
	}
	for _, encoded := range images {
		if _, err := out.Write(encoded); err != nil {
			return err
		}
	}
	return nil
}

func encodeDIB(icon *image.RGBA) []byte {
	size := icon.Bounds().Dx()
	maskStride := ((size + 31) / 32) * 4
	imageSize := size*size*4 + maskStride*size
	var data bytes.Buffer
	header := struct {
		HeaderSize, Width, Height        uint32
		Planes, BitCount                 uint16
		Compression, ImageSize           uint32
		XPixelsPerMeter, YPixelsPerMeter uint32
		ColorsUsed, ColorsImportant      uint32
	}{
		HeaderSize: 40,
		Width:      uint32(size),
		Height:     uint32(size * 2),
		Planes:     1,
		BitCount:   32,
		ImageSize:  uint32(imageSize),
	}
	_ = binary.Write(&data, binary.LittleEndian, header)

	for y := size - 1; y >= 0; y-- {
		for x := 0; x < size; x++ {
			pixel := icon.RGBAAt(x, y)
			_ = data.WriteByte(pixel.B)
			_ = data.WriteByte(pixel.G)
			_ = data.WriteByte(pixel.R)
			_ = data.WriteByte(pixel.A)
		}
	}

	mask := make([]byte, maskStride)
	for y := size - 1; y >= 0; y-- {
		clear(mask)
		for x := 0; x < size; x++ {
			if icon.RGBAAt(x, y).A < 128 {
				mask[x/8] |= 1 << (7 - uint(x%8))
			}
		}
		_, _ = data.Write(mask)
	}
	return data.Bytes()
}

func resize(source image.Image, size int) *image.RGBA {
	bounds := source.Bounds()
	srcSize := bounds.Dx()
	dst := image.NewRGBA(image.Rect(0, 0, size, size))
	for y := 0; y < size; y++ {
		sy := bounds.Min.Y + y*srcSize/size
		for x := 0; x < size; x++ {
			sx := bounds.Min.X + x*srcSize/size
			r, g, b, a := source.At(sx, sy).RGBA()
			dst.SetRGBA(x, y, color.RGBA{
				R: uint8(r >> 8),
				G: uint8(g >> 8),
				B: uint8(b >> 8),
				A: uint8(a >> 8),
			})
		}
	}
	return dst
}

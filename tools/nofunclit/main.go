// Command nofunclit reports anonymous functions (func literals) in Go files.
//
// It is the Go counterpart of the no-arrow-function Biome plugin: functions get a
// name (a declaration or a method) so stack traces and reviews can point at them.
// Test files (_test.go) are skipped, like tests/ is for Biome.
//
// Usage: go -C tools/nofunclit run . <dir>...
package main

import (
	"fmt"
	"go/ast"
	"go/parser"
	"go/token"
	"io/fs"
	"os"
	"path/filepath"
	"strings"
)

func main() {
	if len(os.Args) < 2 {
		fmt.Fprintln(os.Stderr, "usage: nofunclit <dir>...")
		os.Exit(2)
	}
	found := 0
	for _, root := range os.Args[1:] {
		n, err := checkTree(root)
		if err != nil {
			fmt.Fprintln(os.Stderr, err)
			os.Exit(2)
		}
		found += n
	}
	if found > 0 {
		fmt.Fprintf(os.Stderr, "%d anonymous function(s): give them a name\n", found)
		os.Exit(1)
	}
}

// checker walks a tree and reports every func literal it finds.
type checker struct {
	fset  *token.FileSet
	root  string
	found int
}

// checkTree reports every func literal under root and returns how many it found.
func checkTree(root string) (int, error) {
	c := &checker{fset: token.NewFileSet(), root: root}
	err := filepath.WalkDir(root, c.visitFile) //nolint:gosec // walks the directories named on the command line
	return c.found, err
}

func (c *checker) visitFile(path string, entry fs.DirEntry, err error) error {
	if err != nil {
		return err
	}
	if entry.IsDir() {
		return c.skipIgnoredDir(path, entry.Name())
	}
	if !isTarget(path) {
		return nil
	}
	file, err := parser.ParseFile(c.fset, path, nil, parser.SkipObjectResolution)
	if err != nil {
		return err
	}
	ast.Inspect(file, c.visitNode)
	return nil
}

func (c *checker) visitNode(node ast.Node) bool {
	if lit, ok := node.(*ast.FuncLit); ok {
		fmt.Printf("%s: anonymous function; use a named function or method\n", c.fset.Position(lit.Pos()))
		c.found++
	}
	return true
}

// skipIgnoredDir skips what the go tool ignores too: testdata, vendor and
// directories starting with "." or "_". The root itself is always walked.
func (c *checker) skipIgnoredDir(path, name string) error {
	if path == c.root {
		return nil
	}
	if name == "testdata" || name == "vendor" || strings.HasPrefix(name, ".") || strings.HasPrefix(name, "_") {
		return filepath.SkipDir
	}
	return nil
}

func isTarget(path string) bool {
	return strings.HasSuffix(path, ".go") && !strings.HasSuffix(path, "_test.go")
}

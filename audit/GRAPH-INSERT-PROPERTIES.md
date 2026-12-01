# Graph Studio Insert Object Properties

The Insert gallery exposes **39 entries in eight categories**. Single objects use the inspector for their stored native type. Compound scenes keep editable parts and connectors in a group.

| Category | Gallery entries | Stored object and Properties actions |
| --- | --- | --- |
| Shapes | Rectangle, Rounded rectangle | Rectangle with position, width, height, corner radius, stroke, fill and text |
| Shapes | Ellipse, Triangle, Diamond, Hexagon, Block arrow, Star | Closed vector paths with editable anchors, handles, stroke and fill |
| Shapes | Pen | Open or closed vector path with anchor insertion/removal, corner and curve controls and individual or linked handles |
| Shapes | Line, Brace | Native endpoints and endpoint reversal. A line has stroke, dash and arrow ends. A brace has an editable depth |
| Shapes | Connector | Editable endpoints selected on the board, direction, line weight, label and arrow appearance |
| Shapes | Callout | Vector path and text in an editable group |
| Diagrams | Process, Decision tree, Cycle, Hierarchy | Group of editable rectangles, paths, text and connectors as applicable. Open a part in Properties, duplicate or remove parts, or add a connector between parts |
| Diagrams | Array, Matrix | Native table with editable cell values, formatting, ranges, merges and row/column operations |
| Charts | Bar chart, Pie chart | Separate categories retain label, value, color, optional display text and font sizes through add, remove and reorder. Bar values may be signed. Pie values must contain a positive value |
| Text | Text box | Text and inline TeX, position, size, color and italics |
| Table | Blank table | Editable rows, columns, headers and cells. Select a whole row/column or a rectangular range. Merge or unmerge complete cells. Insert above or to the left of the active cell, or remove its row/column |
| Graph | Insert graph | A graph object with vertices and edges. Properties supports naming, editing members, adding vertices and edges and returning to the parent group |
| Graph | Vertex, Edge | Vertex labels, geometry, annotation and colors. Edge direction, label/weight, stroke, arrowheads and editable curve points |
| Image | Image from file | Native raster image, alt text, geometry, proportional resizing and layer placement |
| Icons | Checkmark, Play, Flag | Single editable vector path |
| Icons | Cross, Clock, Lock, Idea, Database, Terminal, Code, Network, Link | Group of editable paths and any constituent rectangles. Select a part to edit its geometry or paint and return to the group |

## Verification

- [Object Properties](../tests/browser/graph-object-properties.py) opens every shape preset apart from Pen/Connector in its per-preset loop, all six diagrams, all twelve icons and the text box. It edits a property, removes a native part and checks exact undo. Dedicated graph and compound-object cases add and edit a part, create an edge or connector, change its direction/label, remove it and reload the document.
- [Chart and table Properties](../tests/browser/graph-data-properties.py) inserts both chart types, Array, Matrix and Blank table on 1280 px desktop and 390 px touch Chromium. It checks chart category edits, order, focus, scroll and undo/redo. It also checks row/column insertion and deletion, whole-range selection and unmerging several regions with one undo. [Rich grid](../tests/browser/graph-rich-grid.py) checks cell/header typography, color, highlight and inline TeX through browser reopening. [Data shape model](../tests/graph-data-shapes.test.mjs) verifies shifted spans, hidden cell strings and indexed formatting.
- [Pen](../tests/browser/graph-vector-pen.py), [edge curves](../tests/browser/graph-edge-curve-points.py) and [raster image](../tests/browser/graph-raster-images.py) exercise their native geometry, image and export controls. [Gallery navigation](../tests/browser/graph-insert-gallery.py) covers bilingual thumbnails, search, cancelling a choice, inserting into the tutorial dialog and the table size limits.

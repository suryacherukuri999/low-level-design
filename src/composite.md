title: Composite: one thing and a group, the same question
sum: Trees of things and groups, such as boxes in boxes or folders in folders, handled by one simple call.
words: composite pattern tree part whole recursive folder file menu group leaf uniform hierarchy file system org chart recursion
code: bad good good
---
Some things contain other things of the same kind: a box with boxes, a folder with folders, a team with teams. You want to ask one question, "how heavy are you?", and not care whether you ask one book or a box full of boxes. That is the **composite** pattern: *a single thing and a group have the same interface.*

> ex: Moving to a new flat|The driver of the moving van asks: "How heavy is this box?" You put it on the scale and read a number. Nobody opens the box, takes out the smaller boxes, opens them too and writes a list. The box simply has a weight.

## The problem: always asking "what are you?"
Without the pattern, the code that adds the weights must know each kind and open each box itself.

```java
import java.util.*;

class Book { int grams = 500; }
class Lamp { int grams = 2000; }
class Box { List<Object> content = new ArrayList<>(); }

class Van {
    int weigh(Object thing) {
        if (thing instanceof Book b) return b.grams;
        if (thing instanceof Lamp l) return l.grams;
        if (thing instanceof Box box) {
            int sum = 300;                                // the empty box
            for (Object inside : box.content) sum += weigh(inside);
            return sum;
        }
        throw new IllegalArgumentException("what is this?");
    }
}

Box box = new Box();
box.content.add(new Book());
box.content.add(new Lamp());
System.out.println(new Van().weigh(box));
```
```python
class Book:
    grams = 500

class Lamp:
    grams = 2000

class Box:
    def __init__(self) -> None:
        self.content: list[object] = []

class Van:
    def weigh(self, thing: object) -> int:
        if isinstance(thing, Book):
            return thing.grams
        if isinstance(thing, Lamp):
            return thing.grams
        if isinstance(thing, Box):
            return 300 + sum(self.weigh(inside) for inside in thing.content)
        raise ValueError("what is this?")

box = Box()
box.content.append(Book())
box.content.append(Lamp())
print(Van().weigh(box))
```
```text
2800
```

It works, until a plant arrives: "what is this?". And the next question, "how much is it worth?", needs the same three `if` again.

## The idea
::uml A box is a thing, and it holds things
interface Thing:hl@1,0 | + grams(): int
Item@0.3,1 | - name: String | - grams: int | + grams(): int
Box@1.7,1 | - content: List | + add(t: Thing): Box | + grams(): int
Item ..|> Thing
Box ..|> Thing
Box 1 o--> 0..* Thing: content
::

The arrow from `Box` back to `Thing` is the whole trick. Because the content is "things" and a box is a thing, boxes can be put into boxes, as deep as you like.

There are three names in the book:

- **Component**: the common interface (`Thing`).
- **Leaf**: a thing without content (`Item`). The word comes from trees.
- **Composite**: a thing with content (`Box`).

```java
import java.util.*;

interface Thing {
    int grams();
    String draw(String space);
}

record Item(String name, int grams) implements Thing {
    @Override public String draw(String space) {
        return space + name + " " + grams + " g\n";
    }
}

class Box implements Thing {
    private static final int EMPTY = 300;
    private final String name;
    private final List<Thing> content = new ArrayList<>();
    Box(String name) { this.name = name; }

    Box add(Thing t) { content.add(t); return this; }

    @Override public int grams() {
        int sum = EMPTY;
        for (Thing t : content) sum += t.grams();         // ask, do not look inside
        return sum;
    }

    @Override public String draw(String space) {
        StringBuilder out = new StringBuilder(space + name + " " + grams() + " g\n");
        for (Thing t : content) out.append(t.draw(space + "  "));
        return out.toString();
    }
}
```
```python
from abc import ABC, abstractmethod
from dataclasses import dataclass

class Thing(ABC):
    @abstractmethod
    def grams(self) -> int: ...

    @abstractmethod
    def draw(self, space: str) -> str: ...

@dataclass(frozen=True)
class Item(Thing):
    name: str
    weight: int

    def grams(self) -> int:
        return self.weight

    def draw(self, space: str) -> str:
        return f"{space}{self.name} {self.weight} g\n"

class Box(Thing):
    EMPTY = 300

    def __init__(self, name: str) -> None:
        self._name = name
        self._content: list[Thing] = []

    def add(self, t: Thing) -> "Box":
        self._content.append(t)
        return self

    def grams(self) -> int:
        return self.EMPTY + sum(t.grams() for t in self._content)  # ask, do not look

    def draw(self, space: str) -> str:
        parts = "".join(t.draw(space + "  ") for t in self._content)
        return f"{space}{self._name} {self.grams()} g\n{parts}"
```

```java
Box kitchen = new Box("kitchen")
    .add(new Item("lamp", 2000))
    .add(new Box("small box").add(new Item("cup", 250)).add(new Item("plate", 450)));
System.out.print(kitchen.draw(""));
System.out.println(new Item("plant", 1800).grams());
```
```python
kitchen = (Box("kitchen")
           .add(Item("lamp", 2000))
           .add(Box("small box").add(Item("cup", 250)).add(Item("plate", 450))))
print(kitchen.draw(""), end="")
print(Item("plant", 1800).grams())
```
```text
kitchen 3300 g
  lamp 2000 g
  small box 1000 g
    cup 250 g
    plate 450 g
1800
```

::tree The question goes down, the numbers come up
kitchen, 3300 g*
  lamp, 2000 g
  small box, 1000 g*
    cup, 250 g
    plate, 450 g
::

Small box: 300 + 250 + 450 = 1,000. Kitchen: 300 + 2,000 + 1,000 = 3,300. Each box only adds what its **direct** content says.

::useq Every box asks only its own content
You:actor | k: Box | lamp: Item | s: Box | cup: Item
0>1: grams()
1>2: grams()
2-->1: 2000
1>3: grams()
3>4: grams()
4-->3: 250
3-->1: 1000 (with the plate)
1-->0: 3300
::

This is **recursion**: a method that calls the same method on smaller parts until it reaches leaves.

## Where to put add()?
This is the known question about this pattern. `add` makes sense for a box, not for a cup.

::stack Two ways, one recommendation
cols: | add() only in Box | add() in the interface Thing
{good} Safe? | Yes, nobody can put something into a cup | No, `cup.add(...)` must throw an error
{eth} Equal treatment | You must know that it is a box when you add | Everything looks the same
{warm} Rule | Take this one | Breaks [the letter L](lsp.html)
::

## Three traps
- **A box in itself.** `box.add(box)` makes an endless loop. For folders and teams check it: walk up from the target and see whether you meet yourself.
- **Always counting again.** With a million files, `size()` walks through the whole tree each time. Keep the sum as a field and tell the parents when something changes.
- **Deep trees.** Recursion uses the call stack. A few thousand levels are too deep for Java and Python. Boxes in boxes are never that deep, so do not worry in an interview.

::tree A new spoon of 50 g: only the boxes above it must be corrected
kitchen, 3350 g*
  lamp, 2000 g
  small box, 1050 g*
    spoon, 50 g*
    cup, 250 g
    plate, 450 g
::

::flow The forbidden circle
A:hl@0,0 | B:s@1.3,0 | C:s@2.6,0
A > B: contains
B > C: contains
C => A: contains?!
::

## Where you meet it
::tables The same shape everywhere
[trees] topic, leaf, composite, question
Files, file, folder, size()
Screens, button, panel, draw()
Shop, product, bundle, price()
Company, person, team, salary()
Rules, one check, all of / one of, isValid()
::

The last line is interesting: "over 18 **and** (member **or** guest of a member)" is also a tree. See [Specification](specification.html).

In design questions you find it in the [in-memory file system](design-file-system.html), in menus of a restaurant and in tasks with subtasks.

> tip: Say it|"A folder and a file both have a size, so both implement `Entry`. A folder holds entries, so folders can be nested. The caller never asks which one it is." That is the pattern in three sentences.

## The official words
| They say | It means |
| **Part-whole hierarchy** | A tree: things that contain things |
| **Node, root** | Any place in the tree, and the one at the top |
| **Uniform treatment** | The caller asks a cup and a box in the same way |
| **Traversal** | Walking through the whole tree |
| **Cycle** | The forbidden circle: a box that contains itself |

!! In a composite, a single thing and a group have the same interface.
!! The group holds things of the common interface, so groups can contain groups.
!! Each group only asks its direct content. The rest happens by itself.

?? What is the main idea of the composite pattern?
A single thing and a group of things have the same interface, so the caller treats both alike.
?? What are leaf and composite?
A leaf has no content, such as an item. A composite holds other things, such as a box.
?? How does a box know its weight?
It adds its own empty weight and the answers of its direct content.
?? Why is add() better only in the box and not in the interface?
A cup cannot hold anything. If the method were in the interface, it would have to throw an error.
?? Which mistake can make the program run for ever?
A box that contains itself, directly or through another box.

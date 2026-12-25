title: Abstraction: one simple call in front, the hard part behind
sum: How to hide twenty steps behind one word, with an abstract class or a small public face, and how abstraction differs from encapsulation.
words: abstraction abstract class interface hide complexity what not how leaky abstraction levels api simple facade template abstraction vs encapsulation
code: long good good
---
**Abstraction** means: show **what** something does and hide **how** it does it. The user of your class needs a few simple words. The difficult steps stay behind the curtain.

> ex: Ordering tea|You say "one green tea, please". You do not say: fill 300 ml of water into the kettle, heat it to 80 degrees, wait two minutes. "One green tea" is the abstraction. If they buy a new kettle tomorrow, you still order the same way.

## The problem: everybody must know every step
A photo shop prints pictures. Without abstraction, each program that wants a print has to do all the steps itself, in the right order.

```java
String photo = "beach.jpg";
String pixels = "pixels of " + photo;          // 1. read the file
pixels = pixels + ", 1800x1200";               // 2. scale to 15x10 cm
pixels = pixels + ", colours corrected";       // 3. correct the colours
System.out.println("warm up the ink printer"); // 4. get the printer ready
System.out.println("spray: " + pixels);        // 5. print
System.out.println("dry for 30 seconds");      // 6. wait, or it smears
```
```python
photo = "beach.jpg"
pixels = "pixels of " + photo           # 1. read the file
pixels = pixels + ", 1800x1200"         # 2. scale to 15x10 cm
pixels = pixels + ", colours corrected" # 3. correct the colours
print("warm up the ink printer")        # 4. get the printer ready
print("spray: " + pixels)               # 5. print
print("dry for 30 seconds")             # 6. wait, or it smears
```
```text
warm up the ink printer
spray: pixels of beach.jpg, 1800x1200, colours corrected
dry for 30 seconds
```

The web shop copies these lines, and the phone app copies them too. When the shop buys a laser printer (no drying, but a hot roller), all copies are wrong.

::flow Every program holds its own copy of all six steps
Web shop:c@0,0 | Phone app:c@0,1
Six steps, copy 1:s@1,0 | Six steps, copy 2:s@1,1
Laser printer^arrives:bad@2,0.5
Web shop > Six steps, copy 1
Phone app > Six steps, copy 2
Laser printer^arrives => Six steps, copy 1: now wrong
Laser printer^arrives => Six steps, copy 2: now wrong
::

## One word for the whole job
What does a program really want to say? `printer.print("beach.jpg")`. So we make this one method public and hide the rest.

There are two printers. Some steps are the same for both (read, scale, correct), others differ (how the picture gets onto the paper). This is the typical case for an **abstract class**: a half-finished class. It contains the shared steps as finished code and leaves the different step open. The open method has no body and is called an **abstract method**.

::uml One public method in front. The step that differs is left open
WebShop@0,0 | - printer: PhotoPrinter
abstract PhotoPrinter:hl@1.5,0 | - done: int | + print(photo) | - prepare(photo): String | # putOnPaper(pixels) *
InkPrinter@1,1 | # putOnPaper(pixels) | LaserPrinter@2,1 | # putOnPaper(pixels)
WebShop --> PhotoPrinter: print
InkPrinter --|> PhotoPrinter
LaserPrinter --|> PhotoPrinter
::

(`#` in the picture means *protected*: only the class and its children may use it. *Slanted* names are abstract.)

```java
abstract class PhotoPrinter {
    private int done = 0;

    void print(String photo) {              // the only thing others see
        String pixels = prepare(photo);
        putOnPaper(pixels);
        done++;
    }

    int done() { return done; }

    private String prepare(String photo) {  // shared, finished
        return photo + " (1800x1200, colours corrected)";
    }

    protected abstract void putOnPaper(String pixels);   // open
}

class InkPrinter extends PhotoPrinter {
    @Override
    protected void putOnPaper(String pixels) {
        System.out.println("spray " + pixels + ", dry 30 seconds");
    }
}

class LaserPrinter extends PhotoPrinter {
    @Override
    protected void putOnPaper(String pixels) {
        System.out.println("press toner " + pixels + ", roll at 200 degrees");
    }
}
```
```python
from abc import ABC, abstractmethod

class PhotoPrinter(ABC):
    def __init__(self) -> None:
        self._done = 0

    def print(self, photo: str) -> None:    # the only thing others see
        pixels = self._prepare(photo)
        self._put_on_paper(pixels)
        self._done += 1

    def done(self) -> int:
        return self._done

    def _prepare(self, photo: str) -> str:  # shared, finished
        return f"{photo} (1800x1200, colours corrected)"

    @abstractmethod
    def _put_on_paper(self, pixels: str) -> None: ...    # open

class InkPrinter(PhotoPrinter):
    def _put_on_paper(self, pixels: str) -> None:
        print(f"spray {pixels}, dry 30 seconds")

class LaserPrinter(PhotoPrinter):
    def _put_on_paper(self, pixels: str) -> None:
        print(f"press toner {pixels}, roll at 200 degrees")
```

The web shop now needs one line, and it is the same line for both printers:

```java
class WebShop {
    private final PhotoPrinter printer;
    WebShop(PhotoPrinter printer) { this.printer = printer; }
    void order(String photo) { printer.print(photo); }
}

new WebShop(new InkPrinter()).order("beach.jpg");
new WebShop(new LaserPrinter()).order("beach.jpg");
```
```python
class WebShop:
    def __init__(self, printer: PhotoPrinter) -> None:
        self._printer = printer

    def order(self, photo: str) -> None:
        self._printer.print(photo)

WebShop(InkPrinter()).order("beach.jpg")
WebShop(LaserPrinter()).order("beach.jpg")
```
```text
spray beach.jpg (1800x1200, colours corrected), dry 30 seconds
press toner beach.jpg (1800x1200, colours corrected), roll at 200 degrees
```

::useq One call from outside, three steps inside
shop: WebShop | printer: InkPrinter
0>1: print("beach.jpg")
1>1: prepare(...): the shared part
1>1: putOnPaper(...): the ink way
1>1: count one more print
1-->0: done
::

You cannot write `new PhotoPrinter()`. The plan is not finished, so the language refuses to build an object from it.

## Three tools for hiding the "how"
::stack Which tool for which case
cols: Tool | Hides | Take it when
{tcp} A normal class with few public methods | The steps inside one class | There is only one way to do the job. This is the most common case
{good} An abstract class | The step that differs, and it shares the rest | Close relatives have code in common
{eth} An [interface](interfaces.html) | Who does it at all | Very different classes do the same job
::

Many beginners think abstraction always needs an abstract class. It does not. A normal class with one clear public method and eight private ones is good abstraction too.

## Layers: each one speaks its own language
Big programs are built in layers. Each layer uses simple words and hides the more detailed layer below it.

::stack One print, four levels
cols: Level | Its words | What it does not know
{good} Web shop | "order this photo" | How a printer works
{tcp} PhotoPrinter | "prepare, put on paper" | How the motor moves
{eth} Printer driver | "row 1: 1800 dots" | What is on the photo
{plain} Motor | "3 steps to the left" | That there is a photo at all
::

A good method stays on **one level**. If you read `prepare(photo)` in one line and `motor.move(3)` in the next, two levels are mixed, and the reader must jump between them.

## When the curtain has holes
Sometimes the inside shows through. Suppose the web shop must call `printer.warmUp()` first, or it gets the error `INK_HEAD_07`. Now the shop knows that there is an ink head. This is a **leaky abstraction**. Two cures: do the hidden step yourself inside `print`, and translate errors into words of the caller ("the printer is not ready").

::flow Tight or leaking
Shop A:c@0,0 | print(photo):ok@1,0 | Ink head:s@2,0
Shop B:c@0,1 | warmUp(), print():bad@1,1
Shop A > print(photo): one word
print(photo) > Ink head: warms it up itself
Shop B => warmUp(), print(): must know the order
warmUp(), print() > Ink head
::

The opposite mistake is **too much** abstraction: a class that only passes the call on to the next class, which passes it on again. Each layer must make something simpler. If it does not, remove it.

## Abstraction or encapsulation?
Interviewers love this question, because the two are neighbours.

::stack Two neighbours
cols: | Abstraction | [Encapsulation](encapsulation.html)
{plain} Question | How simple is it to use? | Who may change the data?
{plain} Hides | The difficult steps | The fields
{plain} Tool | Few methods, interfaces, abstract classes | `private` and methods with rules
{plain} Photo printer | One method `print` instead of six steps | Nobody can set `done` to 9999
{good} In one sentence | You need not know it | You must not touch it
::

> tip: How to find a good abstraction|Write the line you *wish* you could write, before the class exists: `printer.print(photo)`. Then build the class behind this line.

## The official words
| They say | It means |
| **API (application programming interface)** | The few public methods that others may use |
| **Implementation detail** | Something inside that callers must not count on |
| **Concrete class** | A finished class, such as `InkPrinter`. You can make objects from it |
| **Template method** | The pattern behind `print`: fixed order, one open step |
| **Facade** | One simple class in front of many others |

!! Abstraction hides the difficulty, encapsulation protects the data. You need not know it, and you must not touch it.
!! I take an abstract class when close relatives share code, and an interface when different things share an ability.
!! I write the call I wish to have first, and then build the class behind it.

?? What does abstraction mean in one sentence?
Show what something does and hide how it does it.
?? What is an abstract method?
A method without a body. Each child class must fill it in. A class with such a method cannot be used to make objects.
?? Do you need an abstract class for abstraction?
No. A normal class with a small, clear public face hides its steps just as well.
?? What is a leaky abstraction?
One where the user must know details of the inside, for example a certain order of calls or a strange error code.
?? What is the difference between abstraction and encapsulation?
Abstraction makes something easy to use by hiding steps. Encapsulation protects data by allowing changes only through methods.

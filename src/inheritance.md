title: Inheritance: "is a kind of"
sum: How a class takes over from its parent, what happens in memory and at a call, the four shapes of family trees, and when to stay away from it.
words: inheritance extends super superclass subclass parent child override is-a has-a diamond problem mro protected final sealed fragile base class multiple inheritance single multilevel hierarchical
code: shop shop diamond stack
---
With **inheritance** a new class takes over everything from an existing class, and then adds or changes something. The old class is called the **parent** (or superclass), the new one the **child** (or subclass).

> ex: A recipe with one change|Grandmother's bread recipe has nine steps. Your walnut bread is the same recipe, plus "add walnuts" in step 4. You do not write all nine steps again. You write: "like grandmother's bread, but with walnuts".

## The problem: the same lines three times
A shop sells books, magazines and audio books. All of them have a title and a price, and all can be put on sale. Written separately, the same code stands in three classes. A mistake in the sale rule must be corrected three times.

::uml Three classes, and most of it is the same
Book@0,0 | - title: String | - cents: int | - author: String | + sale(percent) | + label(): String
Magazine@1,0 | - title: String | - cents: int | - issue: int | + sale(percent) | + label(): String
AudioBook@2,0 | - title: String | - cents: int | - minutes: int | + sale(percent) | + label(): String
::

## The parent takes the shared part
::uml Shared things go up, special things stay below
abstract Publication:hl@1,0 | - title: String | - cents: int | + sale(percent) | + label(): String
Book@0,1 | - author: String | + label(): String | Magazine@1,1 | - issue: int | + label(): String | AudioBook@2,1 | - minutes: int | + label(): String
Book --|> Publication
Magazine --|> Publication
AudioBook --|> Publication
::

The solid line with the white triangle means "is a kind of". It always points from the child **to the parent**.

```java
abstract class Publication {
    private final String title;
    private int cents;

    Publication(String title, int cents) {
        this.title = title;
        this.cents = cents;
    }

    void sale(int percent) { cents = cents * (100 - percent) / 100; }
    String label() { return title + ", " + cents + " cents"; }
}

class Book extends Publication {
    private final String author;

    Book(String title, int cents, String author) {
        super(title, cents);
        this.author = author;
    }

    @Override
    String label() { return super.label() + ", by " + author; }
}

class AudioBook extends Publication {
    private final int minutes;

    AudioBook(String title, int cents, int minutes) {
        super(title, cents);
        this.minutes = minutes;
    }

    @Override
    String label() { return super.label() + ", " + minutes + " minutes"; }
}
```
```python
from abc import ABC

class Publication(ABC):
    def __init__(self, title: str, cents: int) -> None:
        self._title = title
        self._cents = cents

    def sale(self, percent: int) -> None:
        self._cents = self._cents * (100 - percent) // 100

    def label(self) -> str:
        return f"{self._title}, {self._cents} cents"

class Book(Publication):
    def __init__(self, title: str, cents: int, author: str) -> None:
        super().__init__(title, cents)
        self._author = author

    def label(self) -> str:
        return f"{super().label()}, by {self._author}"

class AudioBook(Publication):
    def __init__(self, title: str, cents: int, minutes: int) -> None:
        super().__init__(title, cents)
        self._minutes = minutes

    def label(self) -> str:
        return f"{super().label()}, {self._minutes} minutes"
```

::note Four pieces of code you must know
extends Publication || "Is a kind of publication, take over everything." In Python: the parent in brackets
super(title, cents) || Call the constructor of the parent. It fills the parent part, so it comes first
@Override label() || The child has its own version of a method of the parent. This is called overriding
super.label() || Inside the new version: use the old one too, and add something
::

```java
Publication novel = new Book("The Long Road", 2000, "Cara");
Publication audio = new AudioBook("Quiet Sea", 1500, 340);
novel.sale(25);
System.out.println(novel.label());
System.out.println(audio.label());
```
```python
novel: Publication = Book("The Long Road", 2000, "Cara")
audio: Publication = AudioBook("Quiet Sea", 1500, 340)
novel.sale(25)
print(novel.label())
print(audio.label())
```
```text
The Long Road, 1500 cents, by Cara
Quiet Sea, 1500 cents, 340 minutes
```

`sale` is written once and works for all. `label` was replaced by each child.

## What is inside a child object?
One book is **one** object with two parts: the fields of the parent and its own field. The private fields of the parent are there too, but the code of `Book` cannot touch them. It has to use the methods.

::cells One Book object in memory
row From Publication: title = "The Long Road":cool, cents = 1500:cool
row From Book: author = "Cara":ok
::

And how does the computer find the right method? It starts at the class of the object and climbs up until somebody has it.

::flow Who has this method? Start below, climb up
novel.label():c@0,0 | novel.sale(25):c@0,1
Book has label():ok@1,0 | Book has no sale():s@1,1
Publication has sale():ok@2,1
novel.label() > Book has label(): found, stop
novel.sale(25) > Book has no sale(): not here
Book has no sale() > Publication has sale(): one step up
::

## The four shapes of a family
::stack Shapes of inheritance
cols: Shape | Picture in words | Java | Python
{good} Single | One child, one parent | yes | yes
{good} Several children | Many children, one parent (our shop) | yes | yes
{warm} Several levels | Grandparent, parent, child | yes, keep it short | yes, keep it short
{hot} Several parents | One child, two parent classes | no | yes, with a fixed order
::

Why does Java forbid two parent classes? Because of the **diamond problem**. A phone is a camera and a music player, and both are devices. Both have their own `start()`. Which one does the phone get?

::uml The diamond: two ways up to the same question
Device@0.5,0 | + start()
Camera@0,1 | + start() | MusicPlayer@1,1 | + start()
Phone:bad@0.5,2
Camera --|> Device
MusicPlayer --|> Device
! Phone --|> Camera: this start()?
! Phone --|> MusicPlayer: or this one?
::

Java allows only one parent class, but many interfaces. If two interfaces bring finished code with the same name, you must decide yourself. Python goes through the parents from left to right, in a fixed list called **MRO** (method resolution order).

```java
interface Camera { default String start() { return "camera on"; } }
interface MusicPlayer { default String start() { return "music on"; } }

class Phone implements Camera, MusicPlayer {
    @Override
    public String start() { return Camera.super.start(); }   // you decide
}

System.out.println(new Phone().start());
```
```python
class Camera:
    def start(self) -> str:
        return "camera on"

class MusicPlayer:
    def start(self) -> str:
        return "music on"

class Phone(Camera, MusicPlayer):   # left to right: Camera wins
    pass

print(Phone().start())
```
```text
camera on
```

## When it goes wrong
**1. The sentence is not true.** Say it aloud: "A book **is a** publication." True. "A car **is an** engine." Wrong, a car **has an** engine. Then put the engine into a field. This is [composition](composition.html).

**2. The child gets things it must not have.** Somebody wants a stack of plates: only the top plate may be taken. They inherit from a list, because a list can store things.

```java
import java.util.*;

class PlateStack extends ArrayList<String> {
    void push(String plate) { add(plate); }
    String pop() { return remove(size() - 1); }
}

PlateStack plates = new PlateStack();
plates.push("red");
plates.push("blue");
plates.add(0, "green");            // pushed in at the bottom. A stack must not allow that
System.out.println(String.join(" ", plates));
```
```python
class PlateStack(list[str]):
    def push(self, plate: str) -> None:
        self.append(plate)

plates = PlateStack()
plates.push("red")
plates.push("blue")
plates.insert(0, "green")          # pushed in at the bottom. A stack must not allow that
print(" ".join(plates))
```
```text
green red blue
```

The stack inherited every method of a list, also those that break its rule. A field `private List<String> plates` with only `push` and `pop` would be right. Java's own old class `Stack` has exactly this fault.

**3. The parent changes and the children break.** A child knows a lot about its parent. That makes the tie very tight. A small change on top can surprise fifty classes below. People call this the *fragile base class*.

::activity May this class inherit?
s:start@0,0
Is the sentence "X is a Y" true?:d@1,0
Does X need every method of Y?:d@1,1
Is Y made to be inherited from?:d@1,2
Inherit:ok@1,3
Put Y into a field of X:hl@2,1
s > Is the sentence "X is a Y" true?
Is the sentence "X is a Y" true? > Does X need every method of Y?: yes
Does X need every method of Y? > Is Y made to be inherited from?: yes
Is Y made to be inherited from? > Inherit: yes
Is the sentence "X is a Y" true? > Put Y into a field of X: no
Does X need every method of Y? > Put Y into a field of X: no
Is Y made to be inherited from? > Put Y into a field of X: no
::

> tip: Keep the tree flat|One parent and one row of children is nearly always enough. With three or more levels nobody can say any more which class does what. In Java you can close a class with `final`, so that nobody inherits from it by accident.

## The official words
| They say | It means |
| **Base class, derived class** | Other names for parent and child |
| **Multilevel, hierarchical inheritance** | Several levels, or several children of one parent |
| **Protected** | Fields and methods that children may use too |
| **Sealed class** | A Java class that lists who may inherit from it |
| **Code reuse** | Using the same code in several places |

!! I inherit only when "X is a Y" is true and X can really do everything that Y can do.
!! Shared code alone is no reason to inherit. For that I put the helper into a field.
!! I keep the family tree flat: one abstract parent and one level of children.

?? What does a child class get from its parent?
All fields and methods. Private ones exist in the object, but the child's code cannot use them directly.
?? What does `super(...)` do?
It calls the constructor of the parent, so that the parent part of the object is filled correctly.
?? What is overriding?
The child writes its own version of a method that the parent already has. For objects of the child, the own version is used.
?? Why can a Java class have only one parent class?
With two parents, both could bring a different version of the same method. Then it is unclear which one counts. That is the diamond problem.
?? A `Stack` that inherits from a list: what is wrong with it?
It also inherits methods like "insert at place 0", which break the rule of a stack. It should hold a list in a private field.

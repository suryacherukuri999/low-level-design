title: Java and Python side by side
sum: All code in this course is shown in both languages. With this page you can read the one you do not know.
words: java vs python syntax difference self this constructor init interface abc protocol record dataclass null none enum list map dict generics generic type parameter translate read code
code: jar jar - shape opt list
---
You need only **one** of the two languages. But a job, a video or a colleague may use the other one, and reading it is easy: the ideas are the same, only the spelling is different. Press **Java** or **Python** above any code block. The page remembers your choice.

> ex: Two cooks, one recipe|One cook writes "250 g flour" and the other writes "flour, 250 g". The cake is the same.

## The same class in both languages
A jar for cookies. It knows how many cookies are inside, and it does not let you take more than there are.

```java
class CookieJar {
    private int cookies;

    CookieJar(int cookies) {
        this.cookies = cookies;
    }

    int take(int wanted) {
        if (wanted <= 0) throw new IllegalArgumentException("take at least one");
        int given = Math.min(wanted, cookies);
        cookies = cookies - given;
        return given;
    }

    boolean isEmpty() {
        return cookies == 0;
    }
}
```
```python
class CookieJar:
    def __init__(self, cookies: int) -> None:
        self._cookies = cookies

    def take(self, wanted: int) -> int:
        if wanted <= 0:
            raise ValueError("take at least one")
        given = min(wanted, self._cookies)
        self._cookies = self._cookies - given
        return given

    def is_empty(self) -> bool:
        return self._cookies == 0
```

And this is how you use it:

```java
CookieJar jar = new CookieJar(3);
System.out.println(jar.take(2));
System.out.println(jar.take(5));
System.out.println(jar.isEmpty());
```
```python
jar = CookieJar(3)
print(jar.take(2))
print(jar.take(5))
print("true" if jar.is_empty() else "false")
```
```text
2
1
true
```

> note: Java pieces without a class|Java wants every line inside a class. On this site, short examples like the last one are shown without it. Imagine them inside `public class Main { public static void main(String[] args) throws Exception { ... } }`.

> tip: Try the code yourself|All code of this course was run with Java 21 and with Python 3.10 or newer. Put the blocks that belong together into one file, one after the other, in Java with the `import` lines at the top. Then type `javac Main.java` and `java Main`, or `python3 main.py`. Change one thing and see what happens: that teaches more than reading.

## Line by line
::note The Java class, explained
private int cookies; || A field. The type stands in front. `private`: only this class may touch it
CookieJar(int cookies) { || The constructor: it has the name of the class and runs once at `new`
this.cookies = cookies; || `this` means: the object itself
int take(int wanted) { || A method. The type of the answer stands in front
throw new IllegalArgumentException(...) || Stop here, something is wrong
new CookieJar(3) || Make a new object
::

::note The Python class, explained
def __init__(self, cookies: int) -> None: || The constructor always has this name
self._cookies = cookies || `self` is the object. The field is born here. The underscore says: private, please do not touch
def take(self, wanted: int) -> int: || `self` stands first in every method. The type of the answer stands after the arrow
raise ValueError(...) || Stop here, something is wrong
CookieJar(3) || Make a new object, without the word `new`
::

::stack Four differences that confuse people at first
cols: | Java | Python
{plain} Blocks | Curly brackets `{ }` | The space at the start of the line
{plain} Private | The compiler forbids it | Only a promise: a name with `_` is not to be touched
{plain} Types | Must be there, checked before the program starts | Only hints, a tool like mypy can check them
{plain} Names | `isEmpty`, `takeAll` | `is_empty`, `take_all`
::

## Two or three lines you will see everywhere
A class that only **holds data** needs no hand-written constructor. Java calls it a `record`, Python a `dataclass`. Both also give you a useful text form and a fair comparison: two points with the same numbers are equal.

```java
record Point(int x, int y) {}

enum Colour { RED, GREEN, BLUE }
```
```python
from dataclasses import dataclass
from enum import Enum, auto

@dataclass(frozen=True)
class Point:
    x: int
    y: int

class Colour(Enum):
    RED = auto()
    GREEN = auto()
    BLUE = auto()
```

The other thing you will see on nearly every page is an **interface**: a promise without code. Java has a word for it. Python uses an abstract class (`ABC`).

::uml The promise "I can tell my area", and two classes that keep it
interface Shape@0.5,0 | + area(): double
Square@0,1 | - side: double | + area(): double
Circle@1,1 | - radius: double | + area(): double
Square ..|> Shape
Circle ..|> Shape
::

```java
interface Shape {
    double area();
}

class Square implements Shape {
    private final double side;
    Square(double side) { this.side = side; }

    @Override
    public double area() { return side * side; }
}

class Circle implements Shape {
    private final double radius;
    Circle(double radius) { this.radius = radius; }

    @Override
    public double area() { return Math.PI * radius * radius; }
}

for (Shape s : new Shape[] { new Square(3), new Circle(1) }) {
    System.out.printf("%.2f%n", s.area());
}
```
```python
from abc import ABC, abstractmethod
from math import pi

class Shape(ABC):
    @abstractmethod
    def area(self) -> float: ...

class Square(Shape):
    def __init__(self, side: float) -> None:
        self._side = side

    def area(self) -> float:
        return self._side * self._side

class Circle(Shape):
    def __init__(self, radius: float) -> None:
        self._radius = radius

    def area(self) -> float:
        return pi * self._radius * self._radius

for s in (Square(3), Circle(1)):
    print(f"{s.area():.2f}")
```
```text
9.00
3.14
```

- `@Override` in Java says: "I mean to replace a method of the parent". The compiler then warns you about typing mistakes.
- `final` in Java means: this field gets its value once and never changes.
- `...` in Python means: nothing here, others must fill it.

## Nothing: null and None
Sometimes there is no answer: no table is free, no user has this name.

```java
import java.util.*;

Map<String, Integer> tables = new HashMap<>();
tables.put("Anna", 4);

Integer t = tables.get("Ben");
System.out.println(t == null ? "no table for Ben" : "table " + t);

Optional<Integer> safe = Optional.ofNullable(tables.get("Anna"));
System.out.println(safe.map(n -> "table " + n).orElse("no table"));
```
```python
tables: dict[str, int] = {"Anna": 4}

t = tables.get("Ben")
print("no table for Ben" if t is None else f"table {t}")

safe: int | None = tables.get("Anna")
print(f"table {safe}" if safe is not None else "no table")
```
```text
no table for Ben
table 4
```

`Optional<Integer>` in Java and `int | None` in Python say the same thing to the reader: *maybe there is nothing. Check first.*

## Lists, maps and short functions
```java
import java.util.*;

List<String> names = new ArrayList<>(List.of("Cara", "Anna", "Ben"));
names.add("Dev");
names.sort(Comparator.comparing(String::length).thenComparing(n -> n));
System.out.println(names);

int letters = names.stream().mapToInt(String::length).sum();
System.out.println(letters + " letters, first: " + names.get(0));
```
```python
names = ["Cara", "Anna", "Ben"]
names.append("Dev")
names.sort(key=lambda n: (len(n), n))
print("[" + ", ".join(names) + "]")

letters = sum(len(n) for n in names)
print(f"{letters} letters, first: {names[0]}")
```
```text
[Ben, Dev, Anna, Cara]
14 letters, first: Ben
```

`n -> n.length()` and `lambda n: len(n)` are both a small function without a name.

`List<String>` in Java and `list[str]` in Python say what is inside: a list of texts. Such types with an open place are called **generics**. You fill the place when you use them.

## The dictionary
| In words | Java | Python |
| A list that grows | `List`, `ArrayList` | `list` |
| Find by name | `Map`, `HashMap` | `dict` |
| Each thing only once | `Set`, `HashSet` | `set` |
| Line up at both ends | `Deque`, `ArrayDeque` | `deque` |
| Smallest first | `PriorityQueue` | `heapq` |
| Only data | `record` | `@dataclass`, frozen |
| A promise | `interface` | `ABC` or `Protocol` |
| Wrong input | `IllegalArgumentException` | `ValueError` |
| Wrong moment | `IllegalStateException` | `RuntimeError` |
| One worker at a time | `ReentrantLock`, `synchronized` | `threading.Lock` with `with` |
| Belongs to the class, not the object | `static` | class field, `@staticmethod` |

::stack Which language should you use in the interview?
cols: Your case | Take
{good} You know both | The one you type faster
{warm} The team works in one of them | Ask. If you know it, take theirs
{good} You know only one | That one. Nearly every company allows it
::

## The official words
| They say | It means |
| **Static typing, dynamic typing** | Types are checked before the program runs, or only while it runs |
| **Duck typing** | If it has the right method, it fits, whatever its class is |
| **Instance** | Another word for an object |
| **Boilerplate** | Code you must write again and again although it says nothing new |
| **Syntax** | The spelling rules of a language |

!! I will write it in Python, but I use type hints so that the structure is as clear as in Java.
!! Python has no real private fields, so I mark them with an underscore and never touch them from outside.
!! For a class that only holds data I use a record in Java or a frozen dataclass in Python.

?? What are the constructors called in Java and in Python?
In Java it has the name of the class. In Python it is always `__init__`.
?? What does the underscore in `_cookies` mean?
"Private, please do not touch." Python does not forbid it, it is an agreement.
?? How do you write an interface in Python?
As an abstract class: it inherits from `ABC`, and its methods are marked with `@abstractmethod`.
?? What is a record?
A small class that only holds data. Constructor, comparison and text form come for free. In Python it is a frozen dataclass.
?? How do both languages show that there may be no answer?
Java with `Optional` or `null`, Python with `None` and a type hint like `int | None`.

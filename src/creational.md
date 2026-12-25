title: Making objects: why "new" needs a thought
sum: What the small word new costs, when it is fine, and the five patterns that take over when it is not.
words: creational patterns new keyword constructor static factory method named constructor singleton builder factory prototype which one coupling creation
code: colour
---
To make an object you write `new Something(...)` in Java or `Something(...)` in Python. That looks harmless. But this line knows a lot: the **exact class**, **all values** of the constructor in the right order, and the **moment** when the object is made. The five creational patterns each take one of these worries away.

> ex: Getting a cake|You can bake it yourself: then you need the recipe, the oven and the time. Or you order it: "a chocolate cake for Saturday". The second way knows less, so it still works when the bakery changes its recipe.

## What the line with new knows
::note One line, four pieces of knowledge
new PostCarrier( || **Which class.** Tomorrow it may be another one
"DE", || **Which values.** What does "DE" mean here?
true, || **In which order.** True what?
new RouteTable("routes.csv")) || **What it needs itself.** Now you also know the routes
::

If this line stands in one place, no problem. If it stands in twenty places, twenty places must change together.

::flow The knowledge spreads
Order screen:s@0,0 | Return screen:s@0,1 | Price page:s@0,2
PostCarrier:hl@1.6,1
Order screen > PostCarrier: new, 3 values
Return screen > PostCarrier: new, 3 values
Price page > PostCarrier: new, 3 values
::

## When new is perfectly fine
Most of the time! Use it without a second thought for

- simple values: `new Money(500)`, `new Point(2, 3)`,
- collections: `new ArrayList<>()`,
- objects that only this class uses and that never have another kind.

A factory for a `Point` is [pattern fever](design-patterns.html).

## The first step: a method with a name
Before you use a big pattern, try the smallest tool: a **static factory method**. That is a static method of the class that creates an object and has a clear name. A constructor cannot have a name of its own, and two constructors with the same types are not possible.

```java
record Colour(int red, int green, int blue) {
    Colour {
        for (int part : new int[] {red, green, blue}) {
            if (part < 0 || part > 255) throw new IllegalArgumentException("0 to 255");
        }
    }

    static Colour ofHex(String hex) {                      // "#ff8800"
        int n = Integer.parseInt(hex.substring(1), 16);
        return new Colour(n >> 16, (n >> 8) & 255, n & 255);
    }

    static Colour grey(int light) { return new Colour(light, light, light); }
}

System.out.println(Colour.ofHex("#ff8800").green());
System.out.println(Colour.grey(120).blue());
System.out.println(Colour.ofHex("#787878").equals(Colour.grey(120)));
```
```python
from dataclasses import dataclass

@dataclass(frozen=True)
class Colour:
    red: int
    green: int
    blue: int

    def __post_init__(self) -> None:
        for part in (self.red, self.green, self.blue):
            if not 0 <= part <= 255:
                raise ValueError("0 to 255")

    @classmethod
    def of_hex(cls, text: str) -> "Colour":  # "#ff8800"
        n = int(text[1:], 16)
        return cls(n >> 16, (n >> 8) & 255, n & 255)

    @classmethod
    def grey(cls, light: int) -> "Colour":
        return cls(light, light, light)

print(Colour.of_hex("#ff8800").green)
print(Colour.grey(120).blue)
print(str(Colour.of_hex("#787878") == Colour.grey(120)).lower())
```
```text
136
120
true
```

`Colour.grey(120)` reads like a sentence. In Java you know such methods already: `List.of(...)`, `LocalDate.of(...)`. In Python they are written with `@classmethod`: `dict.fromkeys(...)`, `date.fromisoformat(...)`.

::uml Two doors with a name, one real constructor behind them
record Colour:hl@0,0 | + red: int | + green: int | + blue: int | + ofHex(hex): Colour $ | + grey(light): Colour $
note N1@1.2,0 | Underlined = static: you call it on the class, not on an object.
N1 .. Colour
::

## The five patterns: which worry do they take?
::stack Five patterns, five questions
cols: Pattern | The worry | The answer
{eth} [Factory method](factory-method.html) | Which class? | A child class decides
{tcp} [Abstract factory](abstract-factory.html) | Do the parts fit together? | One factory makes the whole family
{good} [Builder](builder.html) | Too many values, which is which? | Name them step by step
{warm} [Prototype](prototype.html) | Making it from zero is expensive | Copy one that is ready
{hot} [Singleton](singleton.html) | How many of them? | Exactly one, for everybody
::

::flow A short way to the right one
Problem:hl@0,2
Many optional values:s@1.4,0 | The kind is chosen while it runs:s@1.4,1 | Parts must match:s@1.4,2 | Copy is cheaper:s@1.4,3 | Only one may exist:s@1.4,4
Builder:ok@3,0 | Factory method:ok@3,1 | Abstract factory:ok@3,2 | Prototype:ok@3,3 | Singleton:ok@3,4
Problem > Many optional values
Problem > The kind is chosen while it runs
Problem > Parts must match
Problem > Copy is cheaper
Problem > Only one may exist
Many optional values > Builder
The kind is chosen while it runs > Factory method
Parts must match > Abstract factory
Copy is cheaper > Prototype
Only one may exist > Singleton
::

## Making and using are two jobs
All five patterns share one idea: **the code that uses an object does not have to be the code that makes it.** That is [one job for each class](srp.html) again.

::useq The user of the object never says "new"
You:actor | shop: Checkout | carriers: CarrierFactory | c: Post
0>1: order("post", 900 g)
1>2: create("post")
new 2>3: create
2-->1: c
1>3: cents(900)
3-->1: 350
1-->0: 350 cents
::

If the way of making `Post` changes, only the factory changes.

## What interviews ask about this
Builder, factory method and singleton come up often. Abstract factory is asked as "what is the difference to factory method?". Prototype is rare. A typical small question: *"Where are your objects created?"* A good answer names one place: "In `main`, and vehicles in the `VehicleFactory`."

> tip: A good default|Create the big parts once in `main` and hand them in ([dependency injection](dependency-injection.html)). Create small values where you need them. Use a factory only when the **kind** depends on data that comes in while the program runs.

## The official words
| They say | It means |
| **Instantiation** | Making an object from a class |
| **Tight coupling** | The code that writes `new` is tied to exactly one class |
| **Client code** | The code that needs the object and uses it |
| **Named constructor** | Another name for a static factory method |
| **Object pool** | Not one of the five: used objects are given back and lent again |

!! The word "new" ties you to one class, its values and its order. That is fine for simple values.
!! A static method with a name is the smallest factory, and often enough.
!! Making and using are two jobs. Creational patterns keep them apart.

?? What does a line with `new` know about the class?
Its exact name, all values, their order and what the object needs itself.
?? When is a plain `new` fine?
For simple values, collections and objects that have only one kind.
?? What can a static factory method do that a constructor cannot?
It has a name of its own, and there can be several with the same types of values.
?? Which pattern helps when an object has ten optional values?
The builder.
?? What is the common idea of all creational patterns?
The code that uses an object does not have to know how it is made.

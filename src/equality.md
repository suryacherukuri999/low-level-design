title: Equal or the same?
sum: When two objects count as equal, why a set does not find your seat, and what equals and hashCode have to do with each other.
words: equals hashCode == is identity value object entity record dataclass frozen eq hash set map key bucket comparable comparator compareTo lt sorting immutable
code: a a a b c d
---
Two objects can be alike in two ways. **The same** means: it is one single object, seen twice. **Equal** means: two objects with the same content. Programs must know which one you want, and by default they often take the wrong one.

> ex: Two banknotes|You lend Ben a 10 euro note. Next week you get another 10 euro note back. Is it the same note? No, it has a different serial number. Are they equal? Yes, for paying they are. But if you lent Ben your *bicycle*, you want the same bicycle back, not an equal one.

## The problem: the sold seat that is not sold
A theatre keeps a set of sold seats. Seat B12 is sold. Then somebody asks for B12.

```java
import java.util.*;

class PlainSeat {
    final char row; final int number;
    PlainSeat(char row, int number) { this.row = row; this.number = number; }
}

Set<PlainSeat> sold = new HashSet<>();
sold.add(new PlainSeat('B', 12));
System.out.println(sold.contains(new PlainSeat('B', 12)) ? "sold" : "still free!");
```
```python
class PlainSeat:
    def __init__(self, row: str, number: int) -> None:
        self.row = row
        self.number = number

sold: set[PlainSeat] = {PlainSeat("B", 12)}
print("sold" if PlainSeat("B", 12) in sold else "still free!")
```
```text
still free!
```

Two families will argue about one chair. Why? Nobody told the program what "equal" means for seats. Then it uses the strictest rule: only the very same object is equal to itself.

::flow Two objects, one seat
Question^is B12 sold?:c@0,0 | Seat B12, new object:hl@1,0
Set of sold seats:st@0,1 | Seat B12, old object:s@1,1
Question^is B12 sold? > Seat B12, new object: makes
Set of sold seats > Seat B12, old object: holds
Seat B12, new object => Seat B12, old object: not the same object, so "no"
::

## The cure: compare the content
For small things that are only a value, let the language do the work. A `record` in Java and a frozen `dataclass` in Python compare all fields.

```java
record Seat(char row, int number) {}

Set<Seat> taken = new HashSet<>();
taken.add(new Seat('B', 12));
Seat wish = new Seat('B', 12);
System.out.println(taken.contains(wish) ? "sold" : "still free!");
System.out.println(wish.equals(new Seat('B', 12)) + " " + wish);
```
```python
from dataclasses import dataclass

@dataclass(frozen=True)
class Seat:
    row: str
    number: int

    def __str__(self) -> str:
        return f"Seat[row={self.row}, number={self.number}]"

taken = {Seat("B", 12)}
wish = Seat("B", 12)
print("sold" if wish in taken else "still free!")
print("true" if wish == Seat("B", 12) else "false", wish)
```
```text
sold
true Seat[row=B, number=12]
```

## Values and persons
Before you write a class, ask: what is it?

::stack Two kinds of objects
cols: | A value | A thing with a life (entity)
{plain} Examples | Seat, money, date, colour, address | Person, order, bus card, car
{plain} Equal when | All fields are equal | The id is equal
{plain} Can it change? | No. A new value is a new object | Yes. A person moves, and is still the same person
{plain} Write it as | `record`, frozen `dataclass` | A class with an id
{good} Test question | "Would I accept another one with the same data?" Yes | No, I want exactly this one
::

Two people called Anna Berg, born on the same day, are still two people. So a person has an id, and only the id counts.

```java
class Person {
    private final int id;
    private String city;
    Person(int id, String city) { this.id = id; this.city = city; }

    void moveTo(String newCity) { city = newCity; }

    @Override public boolean equals(Object o) {
        return o instanceof Person p && p.id == id;
    }
    @Override public int hashCode() { return id; }
}

Person first = new Person(7, "Bonn");
Set<Person> members = new HashSet<>(Set.of(first));
first.moveTo("Rome");
System.out.println(members.contains(first) ? "still a member" : "lost");
```
```python
class Person:
    def __init__(self, id: int, city: str) -> None:
        self._id = id
        self._city = city

    def move_to(self, new_city: str) -> None:
        self._city = new_city

    def __eq__(self, other: object) -> bool:
        return isinstance(other, Person) and other._id == self._id

    def __hash__(self) -> int:
        return hash(self._id)

first = Person(7, "Bonn")
members = {first}
first.move_to("Rome")
print("still a member" if first in members else "lost")
```
```text
still a member
```

## Why there are two methods: equals and hashCode
A `HashSet` or a `HashMap` with a million entries finds one in a moment. How? It does not look at all of them. It has many small boxes. From each object it calculates a number, the **hash code**, and this number says which box to use.

::steps How a hash set answers "is seat B12 inside?"
Calculate the hash | From the fields B and 12 comes a number, for example 2058 | hashCode()
Pick the box | With 8 boxes: 2058 divided by 8, the rest is 2. So look into box 2 | one step
Compare inside the box | Only one or two seats are in there. Compare them one by one | equals()
::

::cells Eight boxes. The hash says where to look
row Box: 0, 1, 2, 3, 4, 5, 6, 7
row Inside: :gap, A2, B12:ok, :gap, C7, :gap, A7, :gap
ptr 2: B12 must be here or nowhere
::

From this follows the most important rule on this page: **if two objects are equal, they must have the same hash code.** If you write only `equals` and forget `hashCode`, the search opens the wrong box and finds nothing, although an equal seat lies two boxes further.

::stack What you wrote, and what happens
cols: You wrote | Result in a hash set
{hot} Neither of them | Equal seats are strangers. Duplicates get in
{hot} Only `equals` | Looks into the wrong box, usually finds nothing
{warm} Only `hashCode` | Right box, but the comparison says "not the same object"
{good} Both, from the same fields | Works. This is what `record` and `dataclass` give you
::

(Python helps a little: if you write only `__eq__`, objects can no longer be put into a set at all, and you get an error at once.)

## Never change a key
What happens if a value changes *after* it was put into a set?

```java
class ChangingSeat {
    int number;
    ChangingSeat(int number) { this.number = number; }
    @Override public boolean equals(Object o) {
        return o instanceof ChangingSeat s && s.number == number;
    }
    @Override public int hashCode() { return number; }
}

java.util.Set<ChangingSeat> set = new java.util.HashSet<>();
ChangingSeat seat = new ChangingSeat(12);
set.add(seat);
seat.number = 13;
System.out.println(set.contains(seat) ? "found" : "lost, but it is still inside");
System.out.println("size " + set.size());
```
```python
class ChangingSeat:
    def __init__(self, number: int) -> None:
        self.number = number

    def __eq__(self, other: object) -> bool:
        return isinstance(other, ChangingSeat) and other.number == self.number

    def __hash__(self) -> int:
        return self.number

seat = ChangingSeat(12)
seats = {seat}
seat.number = 13
print("found" if seat in seats else "lost, but it is still inside")
print(f"size {len(seats)}")
```
```text
lost, but it is still inside
size 1
```

::flow The seat stayed in its old box, the search goes to a new one
Seat 12:s@0,0 | Box 4:ok@1,0
Now number 13:hl@0,1 | Box 5, empty:bad@1,1
Seat 12 > Box 4: 12 mod 8 = 4
Now number 13 => Box 5, empty: 13 mod 8 = 5
Now number 13 ~> Box 4: but it still lies here
::

So keys should be **immutable**: made once, never changed. This is why values are `record` and `frozen=True`.

## Texts in Java: a famous trap
```java
String a = "hello";
String b = new String("hello");
System.out.println(a == b ? "same object" : "two objects");
System.out.println(a.equals(b) ? "equal text" : "different text");
```
```python
a = [1, 2]
b = [1, 2]
print("same object" if a is b else "two objects")
print("equal text" if a == b else "different text")
```
```text
two objects
equal text
```

::stack The signs in both languages
cols: Question | Java | Python
{plain} Same object? | `a == b` | `a is b`
{plain} Equal content? | `a.equals(b)` | `a == b`
{plain} Numbers and enums | `==` is right for `int` and enums, but not for `Integer` objects | `==` for numbers, `is` for enums
::

## Smaller or larger
To sort objects, you must also say which one comes first. In Java that is a `Comparator`, in Python a `key`.

```java
import java.util.*;

record Place(char row, int number) {}

List<Place> places = new ArrayList<>(List.of(
    new Place('C', 2), new Place('A', 9), new Place('A', 4)));
places.sort(Comparator.comparing(Place::row).thenComparing(Place::number));
for (Place p : places) System.out.print(p.row() + "" + p.number() + " ");
System.out.println();
```
```python
from dataclasses import dataclass

@dataclass(frozen=True)
class Place:
    row: str
    number: int

places = [Place("C", 2), Place("A", 9), Place("A", 4)]
places.sort(key=lambda p: (p.row, p.number))
print("".join(f"{p.row}{p.number} " for p in places))
```
```text
A4 A9 C2 
```

> tip: The short rule|Value: `record` or frozen `dataclass`, and you are done. Entity: compare the id, and nothing else. Never use something that changes as a key.

## The official words
| They say | It means |
| **Identity, equality** | Being the same object, or having the same content |
| **Value object** | An object that counts only by its content, such as a seat |
| **Bucket** | One of the small boxes of a hash table |
| **Hash collision** | Two different keys land in the same box. Normal, `equals` decides |
| **Natural order** | The usual order of a type. In Java a class shows it with `Comparable` |

!! A seat is a value: two seats with the same row and number are equal. A person is an entity: only the id counts.
!! Equal objects must have the same hash code, otherwise a hash map looks in the wrong box.
!! I make keys immutable. If a key changes inside a map, the entry can no longer be found.

?? What is the difference between "equal" and "the same"?
The same: one single object. Equal: two objects whose content counts as alike, for example two seats B12.
?? Why must `hashCode` be written together with `equals`?
The hash code selects the box, and `equals` compares only inside this box. Equal objects with different hash codes land in different boxes and never meet.
?? How do you compare texts in Java?
With `equals`. The sign `==` asks if it is the same object, and it can say no for equal texts.
?? When is a class a value, when an entity?
A value is replaced by any other with the same data, like money or a date. An entity has a life and an id, like a person or an order.
?? Why should a key in a map never change?
Its box was chosen from the old content. After a change the search looks into another box, and the entry is lost although it is still inside.

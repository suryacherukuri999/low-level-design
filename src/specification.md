title: Specification: conditions like building blocks
sum: Put each condition into a small object and join them with and, or, not. Search filters become short and readable.
words: specification pattern predicate filter search criteria and or not combine business rules composable query flat
code: bad good good func
---
"Show me flats up to 900 euros with two rooms, and a balcony or a garden." Such wishes are made of small conditions. The **specification** pattern puts each condition into an object of its own. Then you join them with **and**, **or** and **not**, like building blocks.

> ex: Sieves in the sandbox|A child has three sieves: one keeps large stones back, one keeps shells, one keeps leaves. They put two sieves on top of each other, and only what falls through both arrives below. Tomorrow they take another pair. Nobody builds a new sieve for each combination.

## The problem: one parameter after the other
```java
import java.util.*;

record Flat(String name, int rent, int rooms, boolean balcony, boolean garden) { }

class Search {
    // null means "I do not care"
    static List<String> find(List<Flat> flats, Integer maxRent, Integer minRooms,
                             Boolean balcony, Boolean garden) {
        List<String> found = new ArrayList<>();
        for (Flat f : flats) {
            if (maxRent != null && f.rent() > maxRent) continue;
            if (minRooms != null && f.rooms() < minRooms) continue;
            if (balcony != null && f.balcony() != balcony) continue;
            if (garden != null && f.garden() != garden) continue;
            found.add(f.name());
        }
        return found;
    }
}

var flats = List.of(new Flat("Mill Street", 850, 2, true, false),
                    new Flat("Lake Road", 890, 3, false, true));
System.out.println(Search.find(flats, 900, 2, true, null));
```
```python
from dataclasses import dataclass

@dataclass(frozen=True)
class Flat:
    name: str
    rent: int
    rooms: int
    balcony: bool
    garden: bool

def find(flats: list[Flat], max_rent: int | None, min_rooms: int | None,
         balcony: bool | None, garden: bool | None) -> list[str]:
    # None means "I do not care"
    found = []
    for f in flats:
        if max_rent is not None and f.rent > max_rent:
            continue
        if min_rooms is not None and f.rooms < min_rooms:
            continue
        if balcony is not None and f.balcony != balcony:
            continue
        if garden is not None and f.garden != garden:
            continue
        found.append(f.name)
    return found

flats = [Flat("Mill Street", 850, 2, True, False), Flat("Lake Road", 890, 3, False, True)]
print(f"[{', '.join(find(flats, 900, 2, True, None))}]")
```
```text
[Mill Street]
```

And now try "balcony **or** garden". It is impossible: this method can only say *and*. Every new wish also needs a new parameter, and soon the call reads `find(flats, 900, 2, null, null, true, null, 5)`.

::cells What does the fifth value mean?
row call: 900, 2, null:hot, null:hot, true:hot, null:hot, 5:hot
note: Nobody can read this line without looking at the method
::

## The pattern
::uml Small conditions, and one that joins two others (Or looks the same)
interface Spec:hl@1.35,0 | + ok(f: Flat): boolean | + and(other): Spec | + or(other): Spec | + not(): Spec
MaxRent@0,1.1 | - limit: int
MinRooms@0.9,1.1 | - rooms: int
HasBalcony@1.8,1.1
And:new@2.7,1.1 | - a: Spec | - b: Spec
MaxRent ..|> Spec
MinRooms ..|> Spec
HasBalcony ..|> Spec
And ..|> Spec
::

Each condition answers only one question: `ok(flat)`? And `And` is itself a condition: it asks its two parts. This is the [composite](composite.html) idea: one block and many blocks look the same from outside.

```java
import java.util.*;

record Flat(String name, int rent, int rooms, boolean balcony, boolean garden) { }

interface Spec {
    boolean ok(Flat f);

    default Spec and(Spec other) { return f -> ok(f) && other.ok(f); }
    default Spec or(Spec other) { return f -> ok(f) || other.ok(f); }
    default Spec not() { return f -> !ok(f); }
}

record MaxRent(int limit) implements Spec {
    public boolean ok(Flat f) { return f.rent() <= limit; }
}
record MinRooms(int rooms) implements Spec {
    public boolean ok(Flat f) { return f.rooms() >= rooms; }
}
record HasBalcony() implements Spec {
    public boolean ok(Flat f) { return f.balcony(); }
}
record HasGarden() implements Spec {
    public boolean ok(Flat f) { return f.garden(); }
}

class Search {
    static List<String> find(List<Flat> flats, Spec wish) {              // one parameter
        return flats.stream().filter(wish::ok).map(Flat::name).toList();
    }
}
```
```python
from abc import ABC, abstractmethod
from dataclasses import dataclass

@dataclass(frozen=True)
class Flat:
    name: str
    rent: int
    rooms: int
    balcony: bool
    garden: bool

class Spec(ABC):
    @abstractmethod
    def ok(self, f: Flat) -> bool: ...

    def __and__(self, other: "Spec") -> "Spec":  # you can write a & b
        return And(self, other)
    def __or__(self, other: "Spec") -> "Spec":  # a | b
        return Or(self, other)
    def __invert__(self) -> "Spec":  # ~a
        return Not(self)

@dataclass(frozen=True)
class And(Spec):
    a: Spec
    b: Spec
    def ok(self, f: Flat) -> bool:
        return self.a.ok(f) and self.b.ok(f)

@dataclass(frozen=True)
class Or(Spec):
    a: Spec
    b: Spec
    def ok(self, f: Flat) -> bool:
        return self.a.ok(f) or self.b.ok(f)

@dataclass(frozen=True)
class Not(Spec):
    a: Spec
    def ok(self, f: Flat) -> bool:
        return not self.a.ok(f)

@dataclass(frozen=True)
class MaxRent(Spec):
    limit: int
    def ok(self, f: Flat) -> bool:
        return f.rent <= self.limit

@dataclass(frozen=True)
class MinRooms(Spec):
    rooms: int
    def ok(self, f: Flat) -> bool:
        return f.rooms >= self.rooms

class HasBalcony(Spec):
    def ok(self, f: Flat) -> bool:
        return f.balcony

class HasGarden(Spec):
    def ok(self, f: Flat) -> bool:
        return f.garden

def find(flats: list[Flat], wish: Spec) -> list[str]:  # one parameter
    return [f.name for f in flats if wish.ok(f)]
```

Now the wish from the beginning reads like the sentence:

```java
List<Flat> flats = List.of(
        new Flat("Mill Street", 850, 2, true, false),
        new Flat("Lake Road", 890, 3, false, true),
        new Flat("Tower", 700, 2, false, false),
        new Flat("Old Town", 1200, 4, true, true));

Spec affordable = new MaxRent(900).and(new MinRooms(2));
Spec outside = new HasBalcony().or(new HasGarden());

System.out.println("wish:       " + Search.find(flats, affordable.and(outside)));
System.out.println("cheap, but: " + Search.find(flats, affordable.and(outside.not())));
```
```python
flats = [
    Flat("Mill Street", 850, 2, True, False),
    Flat("Lake Road", 890, 3, False, True),
    Flat("Tower", 700, 2, False, False),
    Flat("Old Town", 1200, 4, True, True),
]
affordable = MaxRent(900) & MinRooms(2)
outside = HasBalcony() | HasGarden()

print(f"wish:       [{', '.join(find(flats, affordable & outside))}]")
print(f"cheap, but: [{', '.join(find(flats, affordable & ~outside))}]")
```
```text
wish:       [Mill Street, Lake Road]
cheap, but: [Tower]
```

::tree The wish as a tree
AND
  AND (affordable)
    rent up to 900
    2 rooms or more
  OR (outside)
    has a balcony
    has a garden
::

::cells Each flat walks through the tree
row flat: Mill Street, Lake Road, Tower, Old Town
row rent up to 900: yes:ok, yes:ok, yes:ok, no:hot
row 2 rooms: yes:ok, yes:ok, yes:ok, yes:ok
row balcony or garden: yes:ok, yes:ok, no:hot, yes:ok
row result: found:ok, found:ok, :dim, :dim
::

::useq And asks its left part, then its right part
s: Search | a: And | l: affordable | r: outside
0>1: ok(Tower)
1>2: ok(Tower)
2-->1: true
1>3: ok(Tower)
3-->1: false
1-->0: false
::

If the left part already says no, the right part is not asked any more. This is the normal behaviour of `&&` in Java and `and` in Python.

## The short form
Conditions without any data of their own can be plain functions. Java even has a ready interface for this, `Predicate`, with `and`, `or` and `negate` built in.

```java
import java.util.*;
import java.util.function.Predicate;

record Flat(String name, int rent, int rooms) { }

class Specs {
    static Predicate<Flat> maxRent(int limit) { return f -> f.rent() <= limit; }
    static Predicate<Flat> minRooms(int rooms) { return f -> f.rooms() >= rooms; }
}

var flats = List.of(new Flat("Mill Street", 850, 2), new Flat("Tower", 700, 1));
flats.stream().filter(Specs.maxRent(900).and(Specs.minRooms(2)))
        .forEach(f -> System.out.println(f.name()));
```
```python
from collections.abc import Callable
from dataclasses import dataclass

@dataclass(frozen=True)
class Flat:
    name: str
    rent: int
    rooms: int

Rule = Callable[[Flat], bool]

def max_rent(limit: int) -> Rule:
    return lambda f: f.rent <= limit

def min_rooms(rooms: int) -> Rule:
    return lambda f: f.rooms >= rooms

def all_of(*rules: Rule) -> Rule:
    return lambda f: all(rule(f) for rule in rules)

flats = [Flat("Mill Street", 850, 2), Flat("Tower", 700, 1)]
for f in filter(all_of(max_rent(900), min_rooms(2)), flats):
    print(f.name)
```
```text
Mill Street
```

::stack Class or function?
cols: | class per condition | function
{good} Good | can be printed, compared, saved, turned into SQL | very short
{warm} Bad | more code | nobody can look inside
{plain} In an interview | when conditions are the main topic | nearly always enough
::

## Where it is useful
- **Search and filter**: flats, products, hotels, files (`find` in a [file system](design-file-system.html): bigger than 5 MB **and** ending with `.pdf`).
- **Rules**: who may get a discount? Regular customer **and** more than 50 euros, **or** a coupon.
- **Repositories**: `find(spec)` instead of `findByRentAndRoomsAndBalcony(...)`.

> warn: Many flats in a database|`find` above walks through **all** flats. With a million flats the database must do the filtering. Then each condition needs a second method that gives its piece of SQL. Say this in the interview, you do not have to write it.

::flow Who should filter a million flats?
Database:db@0,0 | Program with specs:bad@2.2,0 | 120 flats:s@4,0
Database#2:db@0,1.1 | Program:ok@2.2,1.1 | 120 flats#2:s@4,1.1
Database => Program with specs: 1,000,000 rows
Program with specs > 120 flats
Database#2 +> Program: 120 rows
Program > 120 flats#2
::

> tip: How to notice it|If somebody says "and later users should combine filters freely", answer: "Then I make each filter an object with one method, and join them with 'and' and 'or'."

## The official words
| They say | It means |
| **Criteria** | Another word for the conditions of a search |
| **Business rule** | A condition from real life, such as "rent up to 900" |
| **Composable** | Small parts can be joined to bigger parts of the same kind |
| **Short-circuit evaluation** | If the left part says no, the right part is not asked |
| **Conjunction, disjunction, negation** | The formal words for and, or, not |

!! Each condition is a small object with one method that says yes or no.
!! And, or and not are conditions too, so everything can be combined.
!! For most cases a function (Predicate, lambda) is enough.

?? What does a specification object do?
It answers one question about a thing with yes or no, for example "is the rent at most 900?"
?? Why can And be used like any other condition?
It has the same interface. It asks its two parts and joins their answers.
?? What was impossible with the long list of parameters?
"Or" and "not". The method could only join everything with "and".
?? What is the ready interface for this in Java?
`Predicate`, with the methods `test`, `and`, `or` and `negate`.
?? What is the weak point with a million rows?
The program loads and checks each row. The conditions should be turned into a database query instead.

title: Prototype: copy one that is ready
sum: When copying is easier than building, and why a careless copy changes the original.
words: prototype pattern clone copy deep copy shallow copy copy constructor deepcopy template registry replace with record
code: shallow deep registry
---
Sometimes the easiest way to a new object is to **copy** an existing one and change a detail. A **prototype** is an object that is made to be copied. The idea is simple. The dangerous word in it is "copy": there are two kinds, and one of them bites.

> ex: The form for the monthly report|You do not write the report from an empty page every month. You open last month's file, press "save as", and change the numbers. The file from last month is your prototype.

## The problem: building again and again
A sports club plans training weeks. A week has a name and a list of exercises for each day. Building the first one takes an hour of thinking. The next week is nearly the same: only the running is a little longer.

::cells Two weeks, one difference
row Week 1: Mo run 20, We swim 30, Fr run 20
row Week 2: Mo run 25:hot, We swim 30, Fr run 20
note: writing week 2 from zero would repeat everything that stayed the same
::

So we want: `week2 = week1.copy()`, then change one thing.

## The trap: the shallow copy
```java
import java.util.*;

class Exercise {
    final String name;
    int minutes;
    Exercise(String name, int minutes) { this.name = name; this.minutes = minutes; }
    @Override public String toString() { return name + " " + minutes; }
}

class Week {
    String title;
    List<Exercise> exercises = new ArrayList<>();

    Week shallowCopy() {
        Week w = new Week();
        w.title = title;
        w.exercises = exercises;                          // the same list!
        return w;
    }
}

Week week1 = new Week();
week1.title = "week 1";
week1.exercises.add(new Exercise("run", 20));

Week week2 = week1.shallowCopy();
week2.title = "week 2";
week2.exercises.get(0).minutes = 25;

System.out.println(week1.title + " " + week1.exercises);
System.out.println(week2.title + " " + week2.exercises);
```
```python
import copy

class Exercise:
    def __init__(self, name: str, minutes: int) -> None:
        self.name = name
        self.minutes = minutes

    def __repr__(self) -> str:
        return f"{self.name} {self.minutes}"

class Week:
    def __init__(self, title: str) -> None:
        self.title = title
        self.exercises: list[Exercise] = []

week1 = Week("week 1")
week1.exercises.append(Exercise("run", 20))

week2 = copy.copy(week1)  # shallow: the same list!
week2.title = "week 2"
week2.exercises[0].minutes = 25

print(week1.title, week1.exercises)
print(week2.title, week2.exercises)
```
```text
week 1 [run 25]
week 2 [run 25]
```

We changed week 2, and week 1 changed too. The reason: a variable for a list does not hold the list. It holds an **arrow** to it. A **shallow copy** copies the arrow, not the thing at its end.

::uml Shallow: two weeks, one shared list
object week1: Week@0,0 | title = "week 1"
object week2: Week:new@2,0 | title = "week 2"
object e: Exercise:hl@1,1 | name = "run" | minutes = 25
week1: Week --> e: Exercise
week2: Week --> e: Exercise
::

::uml Deep: everything that can change is copied too
object week1: Week@0,0 | title = "week 1"
object week2: Week:new@1.4,0 | title = "week 2"
object e1: Exercise@0,1 | name = "run" | minutes = 20
object e2: Exercise:new@1.4,1 | name = "run" | minutes = 25
week1: Week --> e1: Exercise
week2: Week --> e2: Exercise
::

## The cure: a deep copy
A **deep copy** also copies the things inside, as far as they can change. The class itself knows best what that is, so the copy method belongs into the class. This is the prototype pattern: *every object can give you a copy of itself.*

```java
import java.util.*;

interface Copyable<T> { T copy(); }

class Exercise implements Copyable<Exercise> {
    final String name;
    int minutes;
    Exercise(String name, int minutes) { this.name = name; this.minutes = minutes; }
    @Override public Exercise copy() { return new Exercise(name, minutes); }
    @Override public String toString() { return name + " " + minutes; }
}

class Week implements Copyable<Week> {
    final String title;
    final List<Exercise> exercises;
    Week(String title, List<Exercise> exercises) {
        this.title = title;
        this.exercises = exercises;
    }

    @Override public Week copy() { return copyAs(title); }

    Week copyAs(String newTitle) {
        List<Exercise> fresh = new ArrayList<>();
        for (Exercise e : exercises) fresh.add(e.copy());         // copy the parts too
        return new Week(newTitle, fresh);
    }
}

Week week1 = new Week("week 1", new ArrayList<>(
    List.of(new Exercise("run", 20), new Exercise("swim", 30))));
Week week2 = week1.copyAs("week 2");
week2.exercises.get(0).minutes = 25;
System.out.println(week1.title + " " + week1.exercises);
System.out.println(week2.title + " " + week2.exercises);
```
```python
import copy

class Exercise:
    def __init__(self, name: str, minutes: int) -> None:
        self.name = name
        self.minutes = minutes

    def __repr__(self) -> str:
        return f"{self.name} {self.minutes}"

class Week:
    def __init__(self, title: str, exercises: list[Exercise]) -> None:
        self.title = title
        self.exercises = exercises

    def copy_as(self, new_title: str) -> "Week":
        fresh = copy.deepcopy(self)  # copies the parts too
        fresh.title = new_title
        return fresh

week1 = Week("week 1", [Exercise("run", 20), Exercise("swim", 30)])
week2 = week1.copy_as("week 2")
week2.exercises[0].minutes = 25
print(week1.title, week1.exercises)
print(week2.title, week2.exercises)
```
```text
week 1 [run 20, swim 30]
week 2 [run 25, swim 30]
```

::useq The week asks each exercise for a copy
You:actor | w1: Week | e: Exercise | w2: Week
0>1: copyAs("week 2")
loop [each exercise]
1>2: copy()
2-->1: a new exercise
end
new 1>3: create with the new list
1-->0: week 2
::

::stack Two kinds of copies
cols: | Shallow copy | Deep copy
{hot} Things inside | Shared | Copied too
{eth} Speed | Fast, always the same | Slower, grows with the content
{good} Safe when | The things inside never change | Always
{plain} Java | `new ArrayList<>(list)` | Your own `copy()` method
{warm} Python | `copy.copy(x)` | `copy.deepcopy(x)`
::

> tip: The best trick|Things that never change do not have to be copied at all. If `Exercise` were a record without setters, both weeks could share it safely. In Java: small changes with a "with" method. In Python: `dataclasses.replace(e, minutes=25)`.

## A shelf of templates
The pattern becomes useful when there are some finished examples with names. A user picks one, gets a **copy**, and changes it. The original on the shelf stays clean.

::uml The shelf gives out copies, never the original
TemplateShelf:hl@0,0 | - plans: Map | + add(name, plan) | + get(name): Plan
Plan@1.5,0 | + copy(): Plan | + add(step)
record Step@3,0 | + name: String | + minutes: int
TemplateShelf 1 o--> 0..* Plan
Plan 1 o--> 0..* Step
::

```java
import java.util.*;

record Step(String name, int minutes) { }

class Plan {
    private final List<Step> steps;
    Plan(List<Step> steps) { this.steps = new ArrayList<>(steps); }
    Plan copy() { return new Plan(steps); }      // steps never change: sharing is safe
    void add(Step s) { steps.add(s); }
    @Override public String toString() { return steps.size() + " steps"; }
}

class TemplateShelf {
    private final Map<String, Plan> plans = new HashMap<>();
    void add(String name, Plan p) { plans.put(name, p); }
    Plan get(String name) { return plans.get(name).copy(); }
}

TemplateShelf shelf = new TemplateShelf();
shelf.add("beginner", new Plan(List.of(new Step("walk", 30), new Step("swim", 15))));
Plan mine = shelf.get("beginner");
mine.add(new Step("yoga", 20));
System.out.println("mine: " + mine + ", template: " + shelf.get("beginner"));
```
```python
from dataclasses import dataclass

@dataclass(frozen=True)
class Step:
    name: str
    minutes: int

class Plan:
    def __init__(self, steps: list[Step]) -> None:
        self._steps = list(steps)

    def copy(self) -> "Plan":
        return Plan(self._steps)  # steps never change: sharing is safe

    def add(self, s: Step) -> None:
        self._steps.append(s)

    def __str__(self) -> str:
        return f"{len(self._steps)} steps"

class TemplateShelf:
    def __init__(self) -> None:
        self._plans: dict[str, Plan] = {}

    def add(self, name: str, p: Plan) -> None:
        self._plans[name] = p

    def get(self, name: str) -> Plan:
        return self._plans[name].copy()

shelf = TemplateShelf()
shelf.add("beginner", Plan([Step("walk", 30), Step("swim", 15)]))
mine = shelf.get("beginner")
mine.add(Step("yoga", 20))
print(f"mine: {mine}, template: {shelf.get('beginner')}")
```
```text
mine: 3 steps, template: 2 steps
```

::useq Take a copy, change the copy
You:actor | shelf: TemplateShelf | t: Plan | mine: Plan
0>1: get("beginner")
1>2: copy()
new 2>3: create
2-->1: the copy
1-->0: the copy
0>3: add(yoga 20)
3-->0: done
0: the template still has 2 steps
::

## When is it worth it?
- Building from zero is **slow**: a file, a network call, a long calculation. The copy is quick.
- There are many nearly equal objects: enemies in a game, form templates, test data.
- You have an object but do not know its class, only that it can copy itself.

> warn: Java's own clone()|Every Java object has a method `clone()`. It makes a shallow copy, needs a special interface and behaves in surprising ways. Most teams avoid it. Write a `copy()` method or a constructor that takes another object.

In interviews this pattern is rare. But the question "**is this a deep or a shallow copy?**" comes often, also when a method returns its inner list. See [Encapsulation](encapsulation.html).

## The official words
| They say | It means |
| **Reference** | The arrow to an object. A shallow copy copies only this |
| **Mutable, immutable** | Can be changed later, or never changes |
| **Copy constructor** | A constructor that takes another object and copies its values |
| **Prototype registry** | The shelf with the finished examples |

!! A prototype is an object that can give you a copy of itself.
!! A shallow copy shares the things inside. A deep copy copies them too.
!! Things that never change can be shared without any danger.

?? When is copying better than building new?
When building is slow or complicated and the new object is nearly the same as one you have.
?? What happened to week 1 when week 2 was a shallow copy?
It changed too, because both used the same list and the same exercises.
?? What does a deep copy do in addition?
It also copies the things inside that can change.
?? Which things do not need to be copied?
Things that never change, such as records, texts and numbers.
?? Why does the template shelf return a copy?
So that the user can change it without changing the template for everybody.

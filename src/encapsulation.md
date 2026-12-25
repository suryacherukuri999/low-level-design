title: Encapsulation: the object guards its own data
sum: Why public fields and careless setters break rules, and how an object protects itself with a few good methods.
words: encapsulation private public getter setter data hiding information hiding invariant immutable defensive copy tell don't ask access modifier property
code: bad good good leak good
---
**Encapsulation** means two things: data and the rules for it live **in the same object**, and nobody else can change the data directly. All changes go through methods, and the methods check the rules.

> ex: A cash machine|The money is inside a steel box. You cannot reach in and take 50 euros. You press buttons, and the machine decides: is the card right, is there enough money, is the daily limit reached? The box is `private`, the buttons are `public`.

## The problem: everybody can write the number
A thermostat keeps a wanted temperature. The rules of the house: never below 5 degrees (the water pipes would freeze) and never above 30. Three programs change the value.

```java
class OpenThermostat {
    double wanted = 20;
}

OpenThermostat t = new OpenThermostat();
t.wanted = 21.5;      // the app on the phone
t.wanted = 205;       // the wall button, a forgotten decimal point: 20.5
t.wanted = -3;        // the holiday program
System.out.println("heating to " + t.wanted);
```
```python
class OpenThermostat:
    def __init__(self) -> None:
        self.wanted = 20.0

t = OpenThermostat()
t.wanted = 21.5       # the app on the phone
t.wanted = 205        # the wall button, a forgotten decimal point: 20.5
t.wanted = -3.0       # the holiday program
print(f"heating to {t.wanted}")
```
```text
heating to -3.0
```

Each of the three programs would have to know the rules, and each new program too. Sooner or later one forgets. And when the pipe breaks, nobody can say who wrote the wrong number.

::flow Without a guard: three writers, no rule
Phone app:c@0,0 | Wall button:c@0,1 | Holiday program:c@0,2
wanted = -3:bad@1,1 | Pipes freeze:bad@2,1
Phone app > wanted = -3: 21.5
Wall button => wanted = -3: 205
Holiday program => wanted = -3: -3
wanted = -3 => Pipes freeze
::

## The object takes over
We lock the number away and put the rules next to it.

::uml Before and after
OpenThermostat:bad@0,0 | + wanted: double
Thermostat:ok@1,0 | - wanted: double | - history: List | + setWanted(degrees) | + warmer() | + colder() | + wanted(): double | + history(): List
::

```java
import java.util.*;

class Thermostat {
    private static final double MIN = 5, MAX = 30;
    private double wanted = 20;
    private final List<Double> history = new ArrayList<>();

    void setWanted(double degrees) {
        if (degrees < MIN || degrees > MAX)
            throw new IllegalArgumentException(degrees + " is outside 5 to 30");
        wanted = degrees;
        history.add(degrees);
    }

    void warmer() { setWanted(Math.min(wanted + 0.5, MAX)); }
    void colder() { setWanted(Math.max(wanted - 0.5, MIN)); }

    double wanted() { return wanted; }
    List<Double> history() { return List.copyOf(history); }
}
```
```python
class Thermostat:
    _MIN = 5.0
    _MAX = 30.0

    def __init__(self) -> None:
        self._wanted = 20.0
        self._history: list[float] = []

    def set_wanted(self, degrees: float) -> None:
        if not self._MIN <= degrees <= self._MAX:
            raise ValueError(f"{degrees} is outside 5 to 30")
        self._wanted = degrees
        self._history.append(degrees)

    def warmer(self) -> None:
        self.set_wanted(min(self._wanted + 0.5, self._MAX))

    def colder(self) -> None:
        self.set_wanted(max(self._wanted - 0.5, self._MIN))

    def wanted(self) -> float:
        return self._wanted

    def history(self) -> tuple[float, ...]:
        return tuple(self._history)
```

```java
Thermostat living = new Thermostat();
living.setWanted(21.5);
living.warmer();
try {
    living.setWanted(205);
} catch (IllegalArgumentException e) {
    System.out.println("refused: " + e.getMessage());
}
System.out.println("still " + living.wanted());
```
```python
living = Thermostat()
living.set_wanted(21.5)
living.warmer()
try:
    living.set_wanted(205.0)
except ValueError as e:
    print(f"refused: {e}")
print(f"still {living.wanted()}")
```
```text
refused: 205.0 is outside 5 to 30
still 22.0
```

::useq The wrong number is stopped at the door
Wall button:actor | living: Thermostat
0>1: setWanted(205)
1>1: between 5 and 30?
alt [yes]
1: store the number, write it into the history
else [no]
1-->0: error: 205.0 is outside 5 to 30
end
::

What did we win?

1. The rule stands **once**, in `setWanted`. A fourth program cannot forget it.
2. The number and the history always fit together, because only one method writes both.
3. When something is wrong, there is one place to look and to set a breakpoint.

::lanes The rule is true before and after every call
x: born, setWanted(21.5), warmer(), setWanted(205), later
lane wanted :: 0-1 20.0:ok; 1-2 21.5:ok; 2-4 22.0:ok
lane history :: 0-1 empty:dim; 1-2 1 entry; 2-4 2 entries
mark 3: refused, nothing changes
::

A rule like "the wanted temperature is always between 5 and 30" is called an **invariant**: it is true after the constructor and after every method. Encapsulation is the tool that keeps invariants true.

## Private fields with setters are not yet encapsulation
Many people make a field private and then add `getX` and `setX` for each one. That is only a longer way to write `public`. Compare:

::stack Three ways to order a change
cols: Style | The caller writes | Who knows the rules
{hot} Public field | `t.wanted = t.wanted + 0.5` | Every caller
{warm} Setter without a check | `t.setWanted(t.getWanted() + 0.5)` | Still every caller
{good} A method that says what you want | `t.warmer()` | The thermostat alone
::

The last line follows the short rule **"tell, don't ask"**: do not ask for the data, calculate outside and write it back. Tell the object what you want, and let it do the work.

::activity What to do with a field
s:start@0,0
Must others read it?:d@1,0
Give no access:ok@2,0
Must others change it?:d@1,1
Only a reading method:ok@2,1
A method named after the action:ok@1,2
s > Must others read it?
Must others read it? > Give no access: no
Must others read it? > Must others change it?: yes
Must others change it? > Only a reading method: no
Must others change it? > A method named after the action: yes, with rules
::

## The back door: a list that you hand out
A private list can still leak. If you return the list itself, the caller holds the same object as you do (see [two variables, one object](classes-objects.html)) and can empty it.

```java
import java.util.*;

class Diary {
    private final List<String> lines = new ArrayList<>();

    void write(String line) { lines.add(line); }
    List<String> leak() { return lines; }                  // the real list
    List<String> safe() { return List.copyOf(lines); }     // a copy nobody can change
}

Diary diary = new Diary();
diary.write("Monday: 21.5");
List<String> copy = diary.safe();
diary.leak().clear();
System.out.println("copy " + copy.size() + ", diary " + diary.safe().size());
```
```python
class Diary:
    def __init__(self) -> None:
        self._lines: list[str] = []

    def write(self, line: str) -> None:
        self._lines.append(line)

    def leak(self) -> list[str]:
        return self._lines                  # the real list

    def safe(self) -> tuple[str, ...]:
        return tuple(self._lines)           # a copy nobody can change

diary = Diary()
diary.write("Monday: 21.5")
copy = diary.safe()
diary.leak().clear()
print(f"copy {len(copy)}, diary {len(diary.safe())}")
```
```text
copy 1, diary 0
```

::flow Hand out a copy, keep the original
Diary:s@1,0
The real list:hl@1,1 | A copy:ok@2,1
Caller A:c@0,1 | Caller B:c@2,2
Diary > The real list: owns
Diary > A copy: safe() makes it
Caller A => The real list: clear() empties the diary
Caller B > A copy: can only read
::

## You may change the inside later
Nobody outside knows how the thermostat stores its number. Suppose you switch from degrees to tenths of a degree, a whole number, because it is more exact. You change one class. All callers still say `warmer()`.

```java
class Thermostat2 {
    private int tenths = 200;
    void warmer() { tenths = Math.min(tenths + 5, 300); }
    double wanted() { return tenths / 10.0; }
}

Thermostat2 kitchen = new Thermostat2();
kitchen.warmer();
System.out.println("kitchen " + kitchen.wanted());
```
```python
class Thermostat2:
    def __init__(self) -> None:
        self._tenths = 200

    def warmer(self) -> None:
        self._tenths = min(self._tenths + 5, 300)

    def wanted(self) -> float:
        return self._tenths / 10

kitchen = Thermostat2()
kitchen.warmer()
print(f"kitchen {kitchen.wanted()}")
```
```text
kitchen 20.5
```

::flow Only the inside was replaced. The callers did not notice
Phone app:c@0,0 | Wall button:c@0,1
warmer():s@1,0 | wanted():s@1,1
wanted = 20.5:x@2,0 | tenths = 205:ok@2,1
zone Outside@1,0,1,1
zone Inside@2,0,2,1
Phone app > warmer()
Wall button > wanted()
warmer() ~> wanted = 20.5: before
wanted() > tenths = 205: now
::

## Two people at once
If two threads press "warmer" at the same moment, private alone does not help. But because all changes go through a few methods, there are only a few doors to lock. With public fields you would have to lock the whole program. How it works: [Locks](locks.html).

> note: Python has no steel box|A name with an underscore, `_wanted`, is an agreement: "do not touch from outside". It works because everybody keeps to it. If you want `t.wanted` to look like a field and still be checked, use `@property`.

## The official words
| They say | It means |
| **Information hiding** | Nobody outside knows how the number is stored |
| **Access modifier** | The words `public`, `private` and `protected` |
| **Getter** | A method that only reads one field |
| **Defensive copy** | The copy that you hand out, so that nobody can change your list |
| **Immutable** | An object that never changes after it was made |

!! Encapsulation is more than private fields. The object owns the rule, so the rule cannot be forgotten.
!! I name methods after what the caller wants, like warmer or cancel, and avoid setters that change one field without a check.
!! I never return my internal list. I return a copy or a read-only view.

?? What two things does encapsulation put together?
The data and the rules for changing it. Both live in the same object, and access from outside goes through its methods.
?? Why is a private field with a plain setter not enough?
Every caller can still write any value. The rule is missing, or it has to be repeated by every caller.
?? What is an invariant? Give an example.
A sentence about an object that is always true, for example: the wanted temperature is between 5 and 30.
?? What goes wrong if you return your internal list?
The caller gets the same list, not a copy. They can add or delete entries without your object noticing it.
?? How does encapsulation help when you change the inside?
Callers only know the methods. As long as these stay the same, you can store the data in another way without breaking them.

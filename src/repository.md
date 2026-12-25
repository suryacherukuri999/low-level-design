title: Repository: the rules do not know the database
sum: A class that feels like a simple list, and hides where the data really lives. The first thing in nearly every design answer.
words: repository pattern dao data access database in memory interface entity save findById find storage persistence test fake service
code: good good good
---
Your program has rules ("a recipe needs at least one ingredient") and it has data that must be stored. The **repository** pattern keeps the two apart. For the rules, the storage looks like a simple collection: put in, find, take out. Whether a database, a file or the memory is behind it, they do not know.

> ex: The librarian|You ask the librarian for a book. They bring it. You do not know whether it stood on a shelf, in the cellar or came from another town. When the library moves its cellar, nothing changes for you. The librarian is the repository.

## The problem: the storage is everywhere
::note Rules and database in one method
var rows = db.query("SELECT * FROM recipe WHERE id = ?", id); || the rule method knows SQL
if (rows.isEmpty()) throw new NotFound(id); || and the form of the answer
int minutes = rows.get(0).getInt("prep") + rows.get(0).getInt("cook"); || and the names of the columns
if (minutes > 30) return "not today"; || here is the only line with a rule
::

Three of four lines are about the database. That has a price:
- You cannot test the rule "not more than 30 minutes" without a database.
- The same query stands in ten places. If a column gets a new name, you must find all ten.
- In an interview there is no database. Would you write SQL on the board?

## The pattern
::uml The service sees only the interface
RecipeService:hl@0.9,0 | - recipes: RecipeStore | + quickOnes(max): List | + add(name, minutes)
interface RecipeStore:new@0.9,1.1 | + save(r: Recipe) | + byId(id): Recipe or nothing | + all(): List
MemoryStore:ok@0,2.2 | - rows: Map
DatabaseStore:dim@1.8,2.2 | - connection
record Recipe@2.4,0.5 | + id: int | + name: String | + minutes: int
RecipeService o--> RecipeStore
MemoryStore ..|> RecipeStore
DatabaseStore ..|> RecipeStore
RecipeStore ..> Recipe
::

- **Entity**: the thing itself (`Recipe`), with an id.
- **Repository**: the interface in the language of the kitchen, not of the database: `byId`, `save`, `all`.
- **Implementation**: one class per kind of storage.
- **Service**: the rules. It gets the repository from outside.

```java
import java.util.*;

record Recipe(int id, String name, int minutes) { }

interface RecipeStore {
    void save(Recipe r);                                  // new or changed
    Optional<Recipe> byId(int id);                        // may find nothing
    List<Recipe> all();
}

class MemoryStore implements RecipeStore {
    private final Map<Integer, Recipe> rows = new TreeMap<>();
    @Override public void save(Recipe r) { rows.put(r.id(), r); }
    @Override public Optional<Recipe> byId(int id) {
        return Optional.ofNullable(rows.get(id));
    }
    @Override public List<Recipe> all() { return List.copyOf(rows.values()); }
}
```
```python
from dataclasses import dataclass
from typing import Protocol

@dataclass(frozen=True)
class Recipe:
    id: int
    name: str
    minutes: int

class RecipeStore(Protocol):
    def save(self, r: Recipe) -> None: ...  # new or changed
    def by_id(self, recipe_id: int) -> Recipe | None: ...  # may find nothing
    def all(self) -> list[Recipe]: ...

class MemoryStore:
    def __init__(self) -> None:
        self._rows: dict[int, Recipe] = {}
    def save(self, r: Recipe) -> None:
        self._rows[r.id] = r
    def by_id(self, recipe_id: int) -> Recipe | None:
        return self._rows.get(recipe_id)
    def all(self) -> list[Recipe]:
        return list(self._rows.values())
```

The version in memory is only a map. It is **all you need in an interview**. The service works with the interface:

```java
class RecipeService {
    private final RecipeStore recipes;
    private int nextId = 1;
    RecipeService(RecipeStore recipes) { this.recipes = recipes; }

    Recipe add(String name, int minutes) {
        if (minutes <= 0) throw new IllegalArgumentException("minutes must be positive");
        Recipe r = new Recipe(nextId++, name, minutes);
        recipes.save(r);
        return r;
    }
    List<String> quickOnes(int maxMinutes) {
        return recipes.all().stream()
                .filter(r -> r.minutes() <= maxMinutes)
                .sorted(Comparator.comparing(Recipe::minutes))
                .map(Recipe::name).toList();
    }
}
```
```python
class RecipeService:
    def __init__(self, recipes: RecipeStore) -> None:
        self._recipes = recipes
        self._next_id = 1

    def add(self, name: str, minutes: int) -> Recipe:
        if minutes <= 0:
            raise ValueError("minutes must be positive")
        r = Recipe(self._next_id, name, minutes)
        self._next_id += 1
        self._recipes.save(r)
        return r

    def quick_ones(self, max_minutes: int) -> list[str]:
        found = [r for r in self._recipes.all() if r.minutes <= max_minutes]
        return [r.name for r in sorted(found, key=lambda r: r.minutes)]
```

```java
RecipeStore store = new MemoryStore();
RecipeService kitchen = new RecipeService(store);
kitchen.add("Lentil soup", 40);
kitchen.add("Omelette", 10);
kitchen.add("Fried rice", 25);

System.out.println("quick: " + String.join(", ", kitchen.quickOnes(30)));
store.save(new Recipe(1, "Lentil soup", 28));             // somebody found a faster way
System.out.println("quick: " + String.join(", ", kitchen.quickOnes(30)));
System.out.println("number 9 exists: " + store.byId(9).isPresent());
```
```python
store = MemoryStore()
kitchen = RecipeService(store)
kitchen.add("Lentil soup", 40)
kitchen.add("Omelette", 10)
kitchen.add("Fried rice", 25)

print(f"quick: {', '.join(kitchen.quick_ones(30))}")
store.save(Recipe(1, "Lentil soup", 28))  # somebody found a faster way
print(f"quick: {', '.join(kitchen.quick_ones(30))}")
print(f"number 9 exists: {str(store.by_id(9) is not None).lower()}")
```
```text
quick: Omelette, Fried rice
quick: Omelette, Fried rice, Lentil soup
number 9 exists: false
```

::useq The service asks in its own words
Anna:actor | k: RecipeService | s: MemoryStore
0>1: quickOnes(30)
1>2: all()
2-->1: 3 recipes
1>1: filter and sort
1-->0: Omelette, Fried rice
::

## Later: a real database
Only one new class is needed, and one changed line where the program starts. The rules stay as they are.

::flow What changes when the database comes
RecipeService:s@0,0.6 | RecipeStore:hl@1.4,0.6
MemoryStore:ok@2.9,0 | DatabaseStore:w@2.9,1.2 | Database:db@4.1,1.2
RecipeService > RecipeStore
RecipeStore > MemoryStore: tests, interview
RecipeStore > DatabaseStore: real program
DatabaseStore > Database: SQL
::

::bars Time for 500 tests of the rules (example: 40 ms per test with a database, 0.1 ms without)
with a database | 20 s | 20 | hot
with the version in memory | 0.05 s | 0.05 | good
::

## What does not belong in it
::stack A good repository is boring
cols: | belongs in | why
{good} find by id, save, delete | repository | storage
{good} find all recipes of an author | repository | the database can do this fast
{hot} "is this recipe quick?" | service or entity | this is a rule
{hot} send a mail after saving | service | has nothing to do with storage
::

> warn: One for each main thing, not for each class|A recipe has ingredients. You do not need an `IngredientStore`: ingredients only live inside a recipe and are saved with it. Make a repository for things that are looked up on their own.

::note In a design question, write only this and say the rest
interface SeatStore { Optional<Seat> byId(int id); void save(Seat s); } || "I hide the storage behind this."
class MemorySeatStore implements SeatStore { ... } || "For today a map. A database later."
::

> tip: The sentence for the interview|"I keep the data behind a small interface. Now it is a map in memory. In production it would be a database class with the same methods, and nothing else changes."

## The official words
| They say | It means |
| **DAO (data access object)** | A close relative that thinks in tables, not in things of the story |
| **Persistence** | Storing data so that it survives a restart |
| **CRUD** | Create, read, update, delete: the four basic actions |
| **Aggregate** | A main thing together with its parts: a recipe and its ingredients |
| **ORM (object-relational mapper)** | A tool that turns rows into objects, such as Hibernate |
| **Data access layer** | The part of a program that talks to the database |

!! A repository looks like a collection and hides where the data lives.
!! The service holds the rules and knows only the interface.
!! In an interview, a version in memory with a map is enough.

?? What does the service know about the storage?
Only the methods of the interface, for example `save` and `byId`. Not whether a map or a database is behind it.
?? Why does this make tests fast?
The tests use the version in memory. No database has to be started or filled.
?? What must change when the program gets a real database?
One new class that implements the interface, and the one line that chooses the implementation.
?? Does "is this recipe quick?" belong in the repository?
No, it is a rule. Rules belong in the service or in the entity itself.
?? Do you need a repository for each class?
No, only for things that are looked up on their own. Parts are saved together with their whole.
